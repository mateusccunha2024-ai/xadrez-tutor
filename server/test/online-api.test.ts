import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

function setup(over = {}) {
  const m = mkEnvOnline({ ADMIN_SECRET: 'admin-secreto-123', ...over });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string, ip = '9.9.9.9') => {
    const headers: Record<string, string> = { 'cf-connecting-ip': ip };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const r = await req('POST', '/online/conta', { apelido }, undefined, `10.0.0.${++n}`);
    expect(r.status).toBe(201);
    return r.j as { id: string; token: string; apelido: string; rating: number };
  };
  /** liga os dois jogadores à partida com WebSockets falsos. */
  const ligar = async (jogoId: string, ...contas: { id: string }[]) => {
    const g = m.games.obj(jogoId);
    const out: { ws: FakeWs; cor: 'b' | 'p'; conta: { id: string }; enviar(msg: object): Promise<void> }[] = [];
    for (const c of contas) {
      const d = await (await m.games.get(jogoId).fetch('https://game/dados', { headers: { 'x-conta': c.id } })).json() as any;
      const ws = new FakeWs();
      await g.ligar(ws, d.cor);
      out.push({ ws, cor: d.cor, conta: c, enviar: (msg) => g.webSocketMessage(ws, JSON.stringify(msg)) });
    }
    return { g, jogadores: out };
  };
  return { ...m, req, conta, ligar };
}

describe('contas', () => {
  it('cria conta, devolve token, e /me funciona só com o token', async () => {
    const s = setup();
    const c = await s.conta('Mateus_10');
    expect(c).toMatchObject({ apelido: 'Mateus_10', rating: 1500 });
    expect(c.token.startsWith(`${c.id}.`)).toBe(true);
    expect((await s.req('GET', '/online/me', undefined, c.token)).j).toMatchObject({ apelido: 'Mateus_10', rating: 1500, partidas: 0 });
    expect((await s.req('GET', '/online/me')).status).toBe(401);
    expect((await s.req('GET', '/online/me', undefined, `${c.id}.errado`)).status).toBe(401);
    expect((await s.req('GET', '/online/me', undefined, 'lixo')).status).toBe(401);
  });

  it('apelido único (ignorando maiúscula/acento/separador), inválido e ofensivo', async () => {
    const s = setup();
    await s.conta('João_Silva');
    const dup = await s.req('POST', '/online/conta', { apelido: 'joao.silva' }, undefined, '1.1.1.1');
    expect(dup.status).toBe(409);
    expect(dup.j.codigo).toBe('apelido_em_uso');
    expect((await s.req('POST', '/online/conta', { apelido: 'a b' })).j.codigo).toBe('apelido_invalido');
    const of = await s.req('POST', '/online/conta', { apelido: 'viado123' });
    expect(of.status).toBe(400);
    expect(of.j.codigo).toBe('apelido_ofensivo');
    expect(of.j.erro).toContain('não é permitido');
  });

  it('limite de contas por IP por hora (e o apelido repetido não gasta o limite)', async () => {
    const s = setup({ ONLINE_CONTAS_POR_HORA: '2' });
    const ip = '5.5.5.5';
    expect((await s.req('POST', '/online/conta', { apelido: 'Alfa1' }, undefined, ip)).status).toBe(201);
    expect((await s.req('POST', '/online/conta', { apelido: 'Alfa1' }, undefined, ip)).status).toBe(409);
    expect((await s.req('POST', '/online/conta', { apelido: 'Beta1' }, undefined, ip)).status).toBe(201);
    const r = await s.req('POST', '/online/conta', { apelido: 'Gama1' }, undefined, ip);
    expect(r.status).toBe(429);
    expect(r.j.codigo).toBe('muitas_contas');
    s.t.now += 3_600_000;
    expect((await s.req('POST', '/online/conta', { apelido: 'Gama1' }, undefined, ip)).status).toBe(201);
  });

  it('limite de taxa por IP nas rotas online', async () => {
    const s = setup({ ONLINE_IP_PER_MINUTE: '10' });
    const c = await s.conta('Rapido1');
    let ultimo = 0;
    for (let i = 0; i < 15; i++) ultimo = (await s.req('GET', '/online/me', undefined, c.token, '7.7.7.7')).status;
    expect(ultimo).toBe(429);
  });

  it('sem os bindings do online, as rotas respondem 503 explicando', async () => {
    const s = setup();
    s.env.FILA = undefined;
    const r = await s.req('POST', '/online/conta', { apelido: 'Teste1' });
    expect(r.status).toBe(503);
    expect(r.j.codigo).toBe('online_desativado');
  });
});

describe('fila e desafio', () => {
  it('fila: dois jogadores do mesmo ritmo e faixa são pareados; esperando até lá; sair da fila', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, a.token)).j).toEqual({ esperando: true });
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, a.token)).j).toEqual({ esperando: true }); // repetir é seguro
    const rb = await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, b.token);
    expect(rb.j.jogoId).toMatch(/^[a-f0-9]{24}$/);
    const ra = await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, a.token);
    expect(ra.j.jogoId).toBe(rb.j.jogoId);
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.jogoId).toBe(rb.j.jogoId);

    const c = await s.conta('Caio_C');
    await s.req('POST', '/online/fila', { ritmo: '5+0', valendo: false }, c.token);
    expect((await s.req('DELETE', '/online/fila', undefined, c.token)).j).toEqual({ ok: true });
    const d = await s.conta('Dani_D');
    expect((await s.req('POST', '/online/fila', { ritmo: '5+0', valendo: false }, d.token)).j).toEqual({ esperando: true }); // Caio saiu
  });

  it('fila: ritmo ou modo diferente não casa; rating longe só casa depois de esperar', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, a.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '5+0', valendo: true }, b.token)).j.esperando).toBe(true);
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.esperando).toBe(true);
    // rating distante: Beto com 1800 (edita direto a conta)
    const st = s.contas.estado(b.id).store;
    const rec: any = st.get('c');
    rec.rating = 1800;
    const c = await s.conta('Caio_C');
    const dist = s.contas.estado(c.id).store.get('c') as any;
    dist.rating = 1500;
    await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, b.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, c.token)).j.esperando).toBe(true);
    s.t.now += 15_000; // faixa 150, ainda longe
    await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, b.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, c.token)).j.esperando).toBe(true);
    for (let i = 0; i < 6; i++) { // fica pingando (como o app) enquanto a faixa abre
      s.t.now += 8_000;
      await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, b.token);
    }
    expect((await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, c.token)).j.jogoId).toBeDefined();
  });

  it('contrato do app: quem espera na fila faz polling só em /me (mantém a vaga) e recebe o jogoId', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    for (let i = 0; i < 5; i++) { // 50 s sem POST: a vaga sobrevive porque /me renova
      s.t.now += 10_000;
      expect((await s.req('GET', '/online/me', undefined, a.token)).j.jogoId).toBeUndefined();
    }
    const jb = (await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.jogoId;
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.jogoId).toBe(jb);
    expect((await s.req('GET', '/online/me', undefined, b.token)).j.jogoId).toBe(jb);
  });

  it('DELETE /online/fila cancela também o desafio pendente', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const d = await s.req('POST', '/online/desafio', { ritmo: '3+2' }, a.token);
    await s.req('DELETE', '/online/fila', undefined, a.token);
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, b.token)).status).toBe(404);
  });

  it('fila: quem para de perguntar sai da fila; ritmo inválido é 400', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    s.t.now += 30_000;
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.esperando).toBe(true);
    expect((await s.req('POST', '/online/fila', { ritmo: '7+7', valendo: false }, a.token)).status).toBe(400);
  });

  it('desafio por código: criar, o amigo aceita, o criador descobre a partida; só um aceita', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const c = await s.conta('Caio_C');
    const d = await s.req('POST', '/online/desafio', { ritmo: '10+0' }, a.token);
    expect(d.status).toBe(201);
    expect(d.j.codigo).toMatch(/^[A-Z2-9]{6}$/);
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, a.token)).j).toEqual({ pronto: false });
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, a.token)).j.codigo).toBe('proprio_desafio');
    const ok = await s.req('POST', `/online/desafio/${d.j.codigo.toLowerCase()}`, undefined, b.token);
    expect(ok.status).toBe(200);
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, a.token)).j).toEqual({ pronto: true, jogoId: ok.j.jogoId });
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, c.token)).status).toBe(409);
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, c.token)).status).toBe(404);
    expect((await s.req('POST', '/online/desafio/ZZZZZZ', undefined, c.token)).status).toBe(404);
    expect((await s.req('POST', '/online/desafio/<x>', undefined, c.token)).status).toBe(404);
    s.t.now += 3 * 3600_000; // KV expira o desafio (o KV de teste não expira sozinho)
  });

  it('bloquear impede pareamento e aceitar desafio; desbloquear volta ao normal', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    expect((await s.req('POST', '/online/bloquear', { apelido: 'beto_b' }, a.token)).j.bloqueados).toEqual(['Beto_B']);
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.bloqueados).toEqual(['Beto_B']);
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.esperando).toBe(true);
    const d = await s.req('POST', '/online/desafio', { ritmo: '3+2' }, a.token);
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, b.token)).status).toBe(404); // bloqueado pelo criador
    await s.req('POST', '/online/desbloquear', { apelido: 'Beto_B' }, a.token);
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.jogoId).toBeDefined();
    expect((await s.req('POST', '/online/bloquear', { apelido: 'Fantasma' }, a.token)).status).toBe(404);
    expect((await s.req('POST', '/online/bloquear', { apelido: 'Ana_A' }, a.token)).status).toBe(404); // a si mesmo
  });
});

describe('partida completa pelo servidor (2 clientes simulados)', () => {
  async function partida(valendo: boolean) {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '3+2', valendo }, b.token)).j.jogoId as string;
    return { s, a, b, jogoId };
  }

  it('jogada completa, mate, rating Glicko-2 aplicado e histórico gravado', async () => {
    const { s, a, b, jogoId } = await partida(true);
    const { jogadores } = await s.ligar(jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((j) => [j.cor, j]));
    expect(jogadores[0].ws.ultimo('estado').fen).toContain('rnbqkbnr');
    for (const [cor, uci] of [['b', 'f2f3'], ['p', 'e7e5'], ['b', 'g2g4'], ['p', 'd8h4']] as const) {
      s.t.now += 2000;
      await porCor[cor].enviar({ t: 'lance', uci });
    }
    const fim = jogadores[0].ws.ultimo('estado').fim;
    expect(fim.resultado).toBe('0-1');
    expect(fim.motivo).toBe('xeque-mate');
    expect(fim.rating.p.delta).toBeGreaterThan(0);
    expect(fim.rating.b.delta).toBeLessThan(0);
    const vencedor = porCor.p.conta === a ? a : b;
    const me = (await s.req('GET', '/online/me', undefined, (vencedor as any).token)).j;
    expect(me.rating).toBe(fim.rating.p.rating);
    expect(me.partidas).toBe(1);
    expect(me.historico[0]).toMatchObject({ jogoId, resultado: '0-1', valendo: true, motivo: 'xeque-mate' });
    expect(me.jogoId).toBeUndefined(); // não está mais em partida
  });

  it('partida casual não mexe no rating', async () => {
    const { s, a, b, jogoId } = await partida(false);
    const { jogadores } = await s.ligar(jogoId, a, b);
    s.t.now += 1000;
    await jogadores.find((j) => j.cor === 'b')!.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000;
    await jogadores.find((j) => j.cor === 'p')!.enviar({ t: 'lance', uci: 'e7e5' });
    await jogadores.find((j) => j.cor === 'p')!.enviar({ t: 'desistir' });
    const fim = jogadores[0].ws.ultimo('estado').fim;
    expect(fim).toEqual({ resultado: '1-0', motivo: 'desistencia' });
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.rating).toBe(1500);
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.partidas).toBe(1);
  });

  it('só os dois jogadores entram; um terceiro é recusado', async () => {
    const { s, jogoId } = await partida(false);
    const c = await s.conta('Caio_C');
    const r = await s.games.get(jogoId).fetch('https://game/ws', { headers: { 'x-conta': c.id, upgrade: 'websocket' } });
    expect(r.status).toBe(403);
    const naoWs = await s.req('GET', `/online/jogo/${jogoId}?token=${c.token}`);
    expect(naoWs.status).toBe(426);
    expect((await s.req('GET', `/online/jogo/${jogoId}?token=lixo`)).status).toBe(401);
    expect((await s.req('GET', `/online/jogo/zzz?token=${c.token}`)).status).toBe(404);
  });

  it('tempo esgotado pelo alarme do Durable Object e reconexão com novo socket', async () => {
    const { s, a, b, jogoId } = await partida(true);
    const { g, jogadores } = await s.ligar(jogoId, a, b);
    const brancas = jogadores.find((j) => j.cor === 'b')!;
    const pretas = jogadores.find((j) => j.cor === 'p')!;
    s.t.now += 1000;
    await brancas.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000;
    await pretas.enviar({ t: 'lance', uci: 'e7e5' });
    // pretas caem e voltam em 10 s com outro socket: o antigo é fechado
    s.t.now += 5000;
    await g.webSocketClose(pretas.ws);
    s.t.now += 10_000;
    const ws2 = new FakeWs();
    await g.ligar(ws2, 'p');
    expect(ws2.ultimo('estado').pgn).toContain('1. e4 e5');
    // brancas somem por 200 s: o relógio (180 s) corre e o alarme dá o tempo
    const alarme = s.games.estado(jogoId).alarme!;
    s.t.now = alarme + 1;
    await g.alarm();
    const fim = ws2.ultimo('estado').fim;
    expect(fim).toMatchObject({ resultado: '0-1', motivo: 'tempo' });
    expect(fim.rating.p.delta).toBeGreaterThan(0);
  });

  it('abandono: desconectado por mais de 60 s perde', async () => {
    const { s, a, b, jogoId } = await partida(true);
    const { g, jogadores } = await s.ligar(jogoId, a, b);
    const brancas = jogadores.find((j) => j.cor === 'b')!;
    const pretas = jogadores.find((j) => j.cor === 'p')!;
    s.t.now += 1000;
    await brancas.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000;
    await pretas.enviar({ t: 'lance', uci: 'e7e5' });
    await g.webSocketClose(brancas.ws);
    s.t.now += 61_000;
    await g.alarm();
    expect(pretas.ws.ultimo('estado').fim).toMatchObject({ resultado: '0-1', motivo: 'abandono' });
  });

  it('revanche cria nova partida com cores trocadas e mesmo ritmo', async () => {
    const { s, a, b, jogoId } = await partida(false);
    const { jogadores } = await s.ligar(jogoId, a, b);
    const brancas = jogadores.find((j) => j.cor === 'b')!;
    const pretas = jogadores.find((j) => j.cor === 'p')!;
    for (const [j, uci] of [[brancas, 'f2f3'], [pretas, 'e7e5'], [brancas, 'g2g4'], [pretas, 'd8h4']] as const) {
      s.t.now += 500;
      await j.enviar({ t: 'lance', uci });
    }
    await brancas.enviar({ t: 'revanche' });
    await pretas.enviar({ t: 'revanche' });
    const novo = brancas.ws.ultimo('revanche').jogoId;
    expect(novo).not.toBe(jogoId);
    const d = (await (await s.games.get(novo).fetch('https://game/dados', { headers: { 'x-conta': a.id } })).json()) as any;
    expect(d.brancas.id).toBe(pretas.conta.id);
    expect(d.ritmo).toBe('3+2');
  });

  it('o corpo Game rejeita /init repetido', async () => {
    const { s, jogoId } = await partida(false);
    const r = await s.games.get(jogoId).fetch('https://game/init', { method: 'POST', body: JSON.stringify({ id: jogoId }) });
    expect(r.status).toBe(409);
  });
});

describe('denunciar, bloquear e revisão de Fair Play', () => {
  it('denúncia usa o jogoId (adversário), conta uma vez por denunciante e exige motivo válido', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.jogoId;
    expect((await s.req('POST', '/online/denuncia', { jogoId, motivo: 'xingar' }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/denuncia', { jogoId, motivo: 'trapaca' }, a.token)).j).toEqual({ ok: true });
    expect((await s.req('POST', '/online/denunciar', { jogoId, motivo: 'trapaca' }, a.token)).status).toBe(200);
    const alvo = s.contas.estado(b.id).store.get('c') as any;
    expect(alvo.denuncias).toBe(1);
    const c = await s.conta('Caio_C');
    expect((await s.req('POST', '/online/denuncia', { jogoId, motivo: 'outro' }, c.token)).status).toBe(404); // não jogou essa partida
    // revisão: só com o segredo
    expect((await s.req('GET', '/online/admin/revisao')).status).toBe(404);
    const rev = await s.req('GET', '/online/admin/revisao', undefined, 'admin-secreto-123');
    expect(rev.j.denuncias[0]).toMatchObject({ de: 'Ana_A', contra: 'Beto_B', motivo: 'trapaca', jogoId });
    // bloquear pela partida
    expect((await s.req('POST', '/online/bloquear', { jogoId }, a.token)).j.bloqueados).toEqual(['Beto_B']);
  });

  it('partida com tempo robótico gera marcação para revisão (sem banir)', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '30+0', valendo: false }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '30+0', valendo: false }, b.token)).j.jogoId;
    const { jogadores } = await s.ligar(jogoId, a, b);
    const brancas = jogadores.find((j) => j.cor === 'b')!;
    const pretas = jogadores.find((j) => j.cor === 'p')!;
    // 40 lances (20 de cada) quaisquer, todos com exatamente 2 s: tempo de robô
    const local = new Chess();
    for (let i = 0; i < 40; i++) {
      const ms = local.moves({ verbose: true });
      const mv = ms[(i * 5 + 3) % ms.length];
      local.move(mv);
      s.t.now += 2000;
      await (i % 2 === 0 ? brancas : pretas).enviar({ t: 'lance', uci: mv.from + mv.to + (mv.promotion ?? '') });
    }
    expect(brancas.ws.ultimo('estado').fim).toBeUndefined();
    await brancas.enviar({ t: 'desistir' });
    const rev = await s.req('GET', '/online/admin/revisao', undefined, 'admin-secreto-123');
    expect(rev.j.marcacoes.length).toBe(2);
    expect(rev.j.marcacoes[0]).toMatchObject({ jogoId, sinais: ['tempo-uniforme'], precisao: null });
    const conta = s.contas.estado(a.id).store.get('c') as any;
    expect(conta.marcas[0].sinais).toContain('tempo-uniforme');
    // marcar não bane: a conta continua jogando
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token)).status).toBe(200);
  });
});
