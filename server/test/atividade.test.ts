import { describe, expect, it } from 'vitest';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';
import { ATRASO_PLIES, estadoEspectador, validarAtividade } from '../src/social/assistir';

function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.2.0.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string; apelido: string };
    await req('POST', '/online/social/idade', { maior13: true }, c.token);
    return { ...c, api: (metodo: string, path: string, body?: unknown) => req(metodo, `/online/social${path}`, body, c.token) };
  };
  type C = Awaited<ReturnType<typeof conta>>;
  const amigos = async (a: C, b: C) => {
    await a.api('POST', '/amigos/pedir', { codigo: b.apelido });
    await b.api('POST', '/amigos/aceitar', { id: a.id });
  };
  /** a desafia b; b aceita; os dois conectam. Devolve o jogo e quem joga de brancas/pretas. */
  const partida = async (a: C, b: C, ritmo = '3+2') => {
    await amigos(a, b);
    const d = await a.api('POST', '/amigos/desafiar', { id: b.id, ritmo });
    expect(d.status).toBe(201);
    const ac = await req('POST', `/online/desafio/${d.j.codigo}`, {}, b.token);
    const jogoId = ac.j.jogoId as string;
    const g = m.games.obj(jogoId);
    const ws = { b: new FakeWs(), p: new FakeWs() };
    await g.ligar(ws.b, 'b');
    await g.ligar(ws.p, 'p');
    const lance = async (cor: 'b' | 'p', uci: string) => { m.t.now += 1000; await g.webSocketMessage(cor === 'b' ? ws.b : ws.p, JSON.stringify({ t: 'lance', uci })); };
    return { jogoId, lance, g };
  };
  return { ...m, req, conta, amigos, partida };
}
const JOGADAS: ['b' | 'p', string][] = [['b', 'e2e4'], ['p', 'e7e5'], ['b', 'g1f3'], ['p', 'b8c6']];

describe('atividade dos amigos', () => {
  it('Escola: aparece só para amigo, vale 2 min (TTL) e some', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1'); const c = await s.conta('Gama1');
    await s.amigos(a, b);
    expect((await b.api('POST', '/atividade', { nivel: 3, licao: 'Garfo do cavalo' })).status).toBe(200);
    expect((await a.api('GET', '/estado')).j.amigos[0].atividade).toEqual({ tipo: 'escola', nivel: 3, licao: 'Garfo do cavalo' });
    expect((await c.api('GET', '/estado')).j.amigos).toHaveLength(0); // não amigo: nada
    s.t.now += 119_000;
    expect((await a.api('GET', '/estado')).j.amigos[0].atividade).toBeDefined();
    s.t.now += 2_000;
    expect((await a.api('GET', '/estado')).j.amigos[0].atividade).toBeUndefined();
  });
  it('opção desligada: o servidor não guarda nem mostra; religar volta ao normal', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1');
    await s.amigos(a, b);
    await b.api('POST', '/atividade', { nivel: 2, licao: 'Peão' });
    expect((await b.api('POST', '/atividade/opcao', { mostrar: false })).j.mostrar).toBe(false);
    expect((await b.api('GET', '/estado')).j.mostrarAtividade).toBe(false);
    expect((await a.api('GET', '/estado')).j.amigos[0].atividade).toBeUndefined(); // apagou o que havia
    expect((await b.api('POST', '/atividade', { nivel: 2, licao: 'Peão' })).j.guardado).toBe(false);
    const rec = s.contas.estado(b.id).store.get('c') as any;
    expect(rec.atividade).toBeUndefined();
    await b.api('POST', '/atividade/opcao', { mostrar: true });
    await b.api('POST', '/atividade', { nivel: 2, licao: 'Peão' });
    expect((await a.api('GET', '/estado')).j.amigos[0].atividade.tipo).toBe('escola');
  });
  it('validação do sinal e bloqueio', async () => {
    expect(validarAtividade({ nivel: 0, licao: 'x' })).toBeNull();
    expect(validarAtividade({ nivel: 1, licao: '   ' })).toBeNull();
    expect(validarAtividade({ nivel: 1, licao: '<b>Oi</b>' })?.licao).toBe('bOi/b');
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1');
    await s.amigos(a, b);
    await b.api('POST', '/atividade', { nivel: 1, licao: 'Oi' });
    await b.api('POST', '/bloquear', { id: a.id });
    expect((await a.api('GET', '/estado')).j.amigos).toHaveLength(0);
    expect((await a.api('POST', '/atividade', { nivel: 'x' })).status).toBe(400);
  });
  it('jogando ao vivo: "contra" o adversário com ritmo, e sai quando a partida acaba', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1'); const c = await s.conta('Gama1');
    await s.amigos(a, c); await s.amigos(b, c);
    const p = await s.partida(a, b, '3+2');
    const ac = (await c.api('GET', '/estado')).j.amigos.find((x: any) => x.apelido === 'Alfa1');
    expect(ac.atividade).toEqual({ tipo: 'jogando', contra: 'Beta1', ritmo: '3+2', ao_vivo: true, jogoId: p.jogoId });
  });
});

describe('assistir partida de amigo', () => {
  it('ao vivo, sem atraso, só amigos, bloqueio e opção desligada', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1'); const c = await s.conta('Gama1'); const x = await s.conta('Xis1');
    await s.amigos(a, c);
    const p = await s.partida(a, b);
    for (const [cor, u] of JOGADAS) await p.lance(cor, u);
    const ver = (t: string, id = p.jogoId) => s.req('GET', `/online/social/assistir/${id}`, undefined, t);
    // quem não é amigo de nenhum jogador: 404
    expect((await ver(x.token)).status).toBe(404);
    // os próprios jogadores: 404 (usam a tela normal)
    expect((await ver(a.token)).status).toBe(404);
    const r = await ver(c.token);
    expect(r.status).toBe(200);
    expect(r.j.ply).toBe(JOGADAS.length - ATRASO_PLIES);
    expect(r.j.atrasado).toBe(false);
    expect(r.j.fim).toBeUndefined();
    expect(r.j.fen.startsWith('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R')).toBe(true); // 1.e4 e5 2.Nf3 Nc6
    expect(r.j.pgn).toContain('Nf3');
    expect(r.j.ids).toBeUndefined();
    // opção desligada por um jogador (o amigo): some para o espectador
    await a.api('POST', '/atividade/opcao', { mostrar: false });
    expect((await ver(c.token)).status).toBe(404);
    await a.api('POST', '/atividade/opcao', { mostrar: true });
    expect((await ver(c.token)).status).toBe(200);
    // bloqueio: amizade desfeita
    await a.api('POST', '/bloquear', { id: c.id });
    expect((await ver(c.token)).status).toBe(404);
    expect((await ver(c.token, 'f'.repeat(24))).status).toBe(404);
  });
  it('quando termina, mostra a partida completa e o resultado', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'); const b = await s.conta('Beta1'); const c = await s.conta('Gama1');
    await s.amigos(b, c);
    const p = await s.partida(a, b);
    // mate do louco, quem for brancas joga f3/g4
    for (const [cor, u] of [['b', 'f2f3'], ['p', 'e7e5'], ['b', 'g2g4'], ['p', 'd8h4']] as const) await p.lance(cor, u);
    const r = await s.req('GET', `/online/social/assistir/${p.jogoId}`, undefined, c.token);
    expect(r.status).toBe(200);
    expect(r.j.ply).toBe(4);
    expect(r.j.atrasado).toBe(false);
    expect(r.j.fim).toMatchObject({ resultado: '0-1', motivo: 'xeque-mate' });
  });
});

describe('estadoEspectador (puro)', () => {
  const l = (uci: string) => ({ uci, san: uci });
  it('mostra todos os lances ao vivo, sem atraso', () => {
    const base = { id: 'x', ritmo: '3+2', brancas: 'A', pretas: 'B', relogio: { b: 1, p: 2 } };
    expect(estadoEspectador({ ...base, lances: [l('e2e4')] }).ply).toBe(1);
    expect(estadoEspectador({ ...base, lances: [l('e2e4'), l('e7e5')] }).ply).toBe(2);
    expect(estadoEspectador({ ...base, lances: [l('e2e4'), l('e7e5'), l('g1f3')] }).vez).toBe('p');
    expect(estadoEspectador({ ...base, lances: [l('e2e4')] }).ultimo).toBe('e2e4');
    expect(estadoEspectador({ ...base, lances: [l('e2e4'), l('e7e5')], fim: { resultado: '1/2-1/2', motivo: 'empate-acordado' } }).ply).toBe(2);
  });
});
