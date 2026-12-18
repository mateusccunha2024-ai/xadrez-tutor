import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline, tokenAdm } from './helpers';

function setup(over = {}) {
  const m = mkEnvOnline({ ADMIN_SECRET: 'admin-secreto-123', ADMIN_GITHUB_LOGINS: 'dono-teste', ...over });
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
  const ligarV = async (v: number, jogoId: string, ...contas: { id: string }[]) => {
    const g = m.games.obj(jogoId);
    const out: { ws: FakeWs; cor: 'b' | 'p'; conta: { id: string }; enviar(msg: object): Promise<void> }[] = [];
    for (const c of contas) {
      const d = await (await m.games.get(jogoId).fetch('https://game/dados', { headers: { 'x-conta': c.id } })).json() as any;
      const ws = new FakeWs();
      await g.ligar(ws, d.cor, v);
      out.push({ ws, cor: d.cor, conta: c, enviar: (msg) => g.webSocketMessage(ws, JSON.stringify(msg)) });
    }
    return { g, jogadores: out };
  };
  const ligar = (jogoId: string, ...contas: { id: string }[]) => ligarV(1, jogoId, ...contas);
  return { ...m, req, conta, ligar, ligarV };
}

describe('contas', () => {
  it('cria conta, devolve token, e /me funciona só com o token', async () => {
    const s = setup();
    const c = await s.conta('Mateus_10');
    expect(c).toMatchObject({ apelido: 'Mateus_10', rating: 100 });
    expect(c.token.startsWith(`${c.id}.`)).toBe(true);
    expect((await s.req('GET', '/online/me', undefined, c.token)).j).toMatchObject({ apelido: 'Mateus_10', rating: 100, partidas: 0 });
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

  it('mantém o limite exato por conta mesmo com Rate Limiting nativo permissivo', async () => {
    const s = setup({ RATE_LIMITER: { limit: async () => ({ success: true }) } });
    const c = await s.conta('ContaLimite1');
    const codes: number[] = [];
    for (let i = 0; i < 95; i++) codes.push((await s.req('GET', '/online/me', undefined, c.token, '7.7.7.7')).status);
    expect(codes.filter((x) => x === 200)).toHaveLength(90);
    expect(codes.filter((x) => x === 429)).toHaveLength(5);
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
    rec.pools = { rapida: { rating: 400, rd: 350, vol: 0.06, partidas: 0 } };
    const c = await s.conta('Caio_C');
    const dist = s.contas.estado(c.id).store.get('c') as any;
    dist.pools = undefined;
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

  it('contrato do app: rating longe casa só com o polling em /me (sem repetir o POST), quando a faixa abre', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    (s.contas.estado(b.id).store.get('c') as any).pools = { rapida: { rating: 400, rd: 350, vol: 0.06, partidas: 0 } };
    await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, a.token);
    s.t.now += 2_000;
    expect((await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, b.token)).j.esperando).toBe(true); // 300 > faixa 100
    let ja: string | undefined;
    for (let i = 0; i < 40 && !ja; i++) { // ~60 s de polling a cada 1,5 s, como o app
      s.t.now += 1_500;
      ja = (await s.req('GET', '/online/me', undefined, a.token)).j.jogoId;
      if (!ja) await s.req('GET', '/online/me', undefined, b.token);
    }
    expect(ja).toMatch(/^[a-f0-9]{24}$/);
    expect((await s.req('GET', '/online/me', undefined, b.token)).j.jogoId).toBe(ja);
  });

  it('depois que a partida acaba, procurar de novo não devolve a partida velha', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+0', valendo: true }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '3+0', valendo: true }, b.token)).j.jogoId;
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.jogoId).toBe(jogoId); // Ana acha pelo /me
    const { jogadores } = await s.ligar(jogoId, a, b);
    await jogadores.find((j) => j.cor === 'p')!.enviar({ t: 'desistir' });
    expect((await s.req('GET', '/online/me?fila=0', undefined, a.token)).j.jogoId).toBeUndefined();
    const de = await s.req('POST', '/online/fila', { ritmo: '3+0', valendo: true }, a.token);
    expect(de.j).toEqual({ esperando: true });
    const c = await s.conta('Caio_C');
    const nova = (await s.req('POST', '/online/fila', { ritmo: '3+0', valendo: true }, c.token)).j.jogoId;
    expect(nova).toMatch(/^[a-f0-9]{24}$/);
    expect(nova).not.toBe(jogoId);
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.jogoId).toBe(nova);
  });

  it('quem já tem partidas diárias demais não aceita desafio diário; id inválido no social é recusado', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const d = await s.req('POST', '/online/desafio', { ritmo: '1d' }, a.token);
    expect(d.status).toBe(201);
    const rec: any = s.contas.estado(b.id).store.get('c');
    rec.diarias = Array.from({ length: 10 }, (_, i) => ({ jogoId: `x${i}`, adversario: 'z', ritmo: '1d', cor: 'b', vez: 'b', prazo: 0, lances: 0, valendo: false }));
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, b.token)).j.codigo).toBe('diarias_demais');
    // id que não é de conta não pode virar Durable Object de lixo
    await s.req('POST', '/online/social/idade', { maior13: true }, a.token);
    expect((await s.req('POST', '/online/social/amigos/remover', { id: '../../x' }, a.token)).j.codigo).toBe('corpo_invalido');
    expect((await s.req('POST', '/online/social/bloquear', { id: 'zz' }, a.token)).j.codigo).toBe('corpo_invalido');
  });

  it('GET /online/avisos junta conversas, amizades e diárias num pedido só', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    await s.req('POST', '/online/desafio', { ritmo: '1d' }, a.token);
    const sem = await s.req('GET', '/online/avisos', undefined, a.token);
    expect(sem.status).toBe(200);
    expect(sem.j.me.id).toBe(a.id);
    expect(Array.isArray(sem.j.me.diarias)).toBe(true);
    await s.req('POST', '/online/social/idade', { maior13: true }, a.token);
    const com = await s.req('GET', '/online/avisos', undefined, a.token);
    expect(Array.isArray(com.j.conversas.conversas)).toBe(true);
    expect(Array.isArray(com.j.estado.amigos)).toBe(true);
    expect((await s.req('GET', '/online/avisos')).status).toBe(401);
  });

  it('com partida ao vivo em andamento, entrar na fila devolve a mesma partida', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token);
    const j = (await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, b.token)).j.jogoId;
    expect(j).toBeDefined();
    const de_novo = await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, a.token);
    expect(de_novo.j).toMatchObject({ jogoId: j, jaEmPartida: true });
  });

  it('desafio: no máximo 1 a cada 5 segundos', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    expect((await s.req('POST', '/online/desafio', { ritmo: '3+2' }, a.token)).status).toBe(201);
    const r = await s.req('POST', '/online/desafio', { ritmo: '3+2' }, a.token);
    expect(r.status).toBe(429);
    expect(r.j.codigo).toBe('desafio_espere');
    s.t.now += 5_000;
    expect((await s.req('POST', '/online/desafio', { ritmo: '3+2' }, a.token)).status).toBe(201);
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
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, a.token)).j).toEqual({ pronto: true, jogoId: ok.j.jogoId, valendo: false });
    expect((await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, c.token)).status).toBe(409);
    // quem abre o link depois: vê o convite, já aceito
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, c.token)).j).toEqual({ pronto: false, convite: { apelido: 'Ana_A', ritmo: '10+0', valendo: false, aceito: true } });
    expect((await s.req('POST', '/online/desafio/ZZZZZZ', undefined, c.token)).status).toBe(404);
    expect((await s.req('POST', '/online/desafio/<x>', undefined, c.token)).status).toBe(404);
    s.t.now += 3 * 3600_000; // KV expira o desafio (o KV de teste não expira sozinho)
  });

  it('desafio por link: quem recebe vê quem desafiou, o ritmo e se vale rating; bloqueio esconde', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const c = await s.conta('Caio_C');
    const d = await s.req('POST', '/online/desafio', { ritmo: '5+0', valendo: true }, a.token);
    const v = await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, b.token);
    expect(v.j).toEqual({ pronto: false, convite: { apelido: 'Ana_A', ritmo: '5+0', valendo: true, aceito: false } });
    expect(JSON.stringify(v.j)).not.toContain(a.id);
    expect((await s.req('POST', '/online/bloquear', { apelido: 'Caio_C' }, a.token)).status).toBe(200);
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, c.token)).status).toBe(404);
    expect((await s.req('GET', '/online/desafio/ZZZZZZ', undefined, b.token)).status).toBe(404);
  });

  it('desafio: se a partida não for criada, o contador de uso é desfeito e dá para aceitar de novo', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const d = await s.req('POST', '/online/desafio', { ritmo: '10+0' }, a.token);
    const games = s.env.GAMES!;
    const getOriginal = games.get.bind(games);
    games.get = () => { throw new Error('DO fora do ar'); };
    const r = await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, b.token);
    games.get = getOriginal;
    expect(r.status).toBe(503);
    expect(r.j.codigo).toBe('desafio_falhou');
    expect((await s.req('GET', `/online/desafio/${d.j.codigo}`, undefined, a.token)).j).toEqual({ pronto: false });
    const ok = await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, b.token);
    expect(ok.status).toBe(200);
    expect(ok.j.jogoId).toBeTruthy();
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

  it('jogada completa, mate, rating Glicko aplicado e histórico gravado', async () => {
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
    expect(fim.rating.b.delta).toBeLessThanOrEqual(0); // 100 é o piso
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
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.rating).toBe(100);
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.partidas).toBe(1);
  });

  it('resultado que falhou para uma conta é reenviado pelo alarme, sem contar duas vezes', async () => {
    const { s, a, b, jogoId } = await partida(true);
    const orig = s.contas.get.bind(s.contas);
    let falhar = true;
    (s.contas as any).get = (id: string) => {
      const st = orig(id);
      if (id !== a.id) return st;
      return { fetch: async (u: any, i?: any) => { if (falhar && String(typeof u === 'string' ? u : u.url).includes('/resultado')) throw new Error('fora'); return st.fetch(u, i); } };
    };
    const { jogadores } = await s.ligar(jogoId, a, b);
    s.t.now += 1000;
    await jogadores.find((j) => j.cor === 'b')!.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000;
    await jogadores.find((j) => j.cor === 'p')!.enviar({ t: 'lance', uci: 'e7e5' });
    await jogadores.find((j) => j.cor === 'p')!.enviar({ t: 'desistir' });
    expect(s.games.estado(jogoId).store.get('pend')).toBeDefined();
    const st = s.games.estado(jogoId);
    expect(st.alarme! - s.t.now).toBeLessThanOrEqual(60_000);
    const pa = (await s.req('GET', '/online/me', undefined, a.token)).j.partidas;
    const pb = (await s.req('GET', '/online/me', undefined, b.token)).j.partidas;
    falhar = false;
    await s.games.obj(jogoId).alarm();
    await s.games.obj(jogoId).alarm(); // repetido: não conta de novo
    expect(s.games.estado(jogoId).store.get('pend')).toBeUndefined();
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.partidas).toBe(pa + 1);
    expect((await s.req('GET', '/online/me', undefined, b.token)).j.partidas).toBe(pb);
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
    // brancas somem: passado 1 min sem jogar, o alarme encerra por inatividade
    const alarme = s.games.estado(jogoId).alarme!;
    s.t.now = alarme + 1;
    await g.alarm();
    const fim = ws2.ultimo('estado').fim;
    expect(fim).toMatchObject({ resultado: '0-1', motivo: 'inatividade' });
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
    expect((await s.req('GET', '/admin/v2/revisao')).status).toBe(404);
    expect((await s.req('GET', '/online/admin/revisao', undefined, 'admin-secreto-123')).status).toBe(404);
    const rev = await s.req('GET', '/admin/v2/revisao', undefined, await tokenAdm(s.env, s.t.now));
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
    const rev = await s.req('GET', '/admin/v2/revisao', undefined, await tokenAdm(s.env, s.t.now));
    expect(rev.j.marcacoes.length).toBe(2);
    expect(rev.j.marcacoes[0]).toMatchObject({ jogoId, sinais: ['tempo-uniforme'], precisao: null });
    const conta = s.contas.estado(a.id).store.get('c') as any;
    expect(conta.marcas[0].sinais).toContain('tempo-uniforme');
    // marcar não bane: a conta continua jogando
    expect((await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: false }, a.token)).status).toBe(200);
  });
});

describe('K3: ritmos novos, diárias e pools de rating', () => {
  it('fila e desafio aceitam todos os ritmos novos; ritmo desconhecido é 400', async () => {
    const s = setup();
    const a = await s.conta('Ana_K3');
    for (const r of ['1+1', '2+1', '3+0', '5+3', '10+5', '30+20']) {
      expect((await s.req('POST', '/online/fila', { ritmo: r, valendo: false }, a.token)).status).toBe(200);
      await s.req('DELETE', '/online/fila', undefined, a.token);
    }
    expect((await s.req('POST', '/online/desafio', { ritmo: '5+3' }, a.token)).status).toBe(201);
    expect((await s.req('POST', '/online/fila', { ritmo: '4d', valendo: false }, a.token)).status).toBe(400);
  });

  it('fila por ritmo: 5+3 não casa com 5+0', async () => {
    const s = setup();
    const a = await s.conta('Ana_R1');
    const b = await s.conta('Beto_R1');
    await s.req('POST', '/online/fila', { ritmo: '5+3', valendo: false }, a.token);
    expect((await s.req('POST', '/online/fila', { ritmo: '5+0', valendo: false }, b.token)).j.esperando).toBe(true);
  });

  it('diária: aparece em "minhas partidas diárias" dos dois, sem prender o /me depois de 1 min', async () => {
    const s = setup();
    const a = await s.conta('Ana_D1');
    const b = await s.conta('Beto_D1');
    await s.req('POST', '/online/fila', { ritmo: '2d', valendo: true }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '2d', valendo: true }, b.token)).j.jogoId as string;
    const me = (await s.req('GET', '/online/me', undefined, a.token)).j;
    expect(me.jogoId).toBe(jogoId); // quem esperava na fila acha a partida
    expect(me.diarias).toHaveLength(1);
    expect(me.diarias[0]).toMatchObject({ jogoId, ritmo: '2d', adversario: 'Beto_D1', vez: 'b' });
    expect(me.diarias[0].prazo).toBe(s.t.now + 2 * 24 * 3600_000);
    s.t.now += 61_000;
    const depois = (await s.req('GET', '/online/me', undefined, a.token)).j;
    expect(depois.jogoId).toBeUndefined();
    expect(depois.diarias).toHaveLength(1);
  });

  it('diária: lance atualiza a lista; prazo vencido (alarme) encerra e tira da lista', async () => {
    const s = setup();
    const a = await s.conta('Ana_D2');
    const b = await s.conta('Beto_D2');
    await s.req('POST', '/online/fila', { ritmo: '1d', valendo: true }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '1d', valendo: true }, b.token)).j.jogoId as string;
    const { jogadores } = await s.ligar(jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((j) => [j.cor, j]));
    s.t.now += 3600_000;
    await porCor.b.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 3600_000;
    await porCor.p.enviar({ t: 'lance', uci: 'e7e5' });
    const contaB = porCor.b.conta as unknown as { token: string };
    let me = (await s.req('GET', '/online/me', undefined, contaB.token)).j;
    expect(me.diarias[0]).toMatchObject({ vez: 'b', lances: 2 });
    // o app fechou: o alarme do servidor decide
    const st = s.games.states.get(jogoId)!;
    s.t.now = st.alarme!;
    await s.games.obj(jogoId).alarm();
    me = (await s.req('GET', '/online/me', undefined, contaB.token)).j;
    expect(me.diarias).toHaveLength(0);
    expect(me.historico[0]).toMatchObject({ jogoId, resultado: '0-1', motivo: 'tempo', ritmo: '1d' });
  });

  it('v=2 recebe lance compacto; cliente antigo recebe o estado completo', async () => {
    const s = setup();
    const a = await s.conta('Ana_V2');
    const b = await s.conta('Beto_V2');
    await s.req('POST', '/online/fila', { ritmo: '5+3', valendo: false }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '5+3', valendo: false }, b.token)).j.jogoId as string;
    const novo = await s.ligarV(2, jogoId, a);
    const g = novo.g;
    const dB = await (await s.games.get(jogoId).fetch('https://game/dados', { headers: { 'x-conta': b.id } })).json() as any;
    const velho = new FakeWs();
    await g.ligar(velho, dB.cor); // sem v: protocolo antigo
    const eu = novo.jogadores[0];
    const quemJoga = eu.cor === 'b' ? eu : { enviar: (m: object) => g.webSocketMessage(velho, JSON.stringify(m)) };
    s.t.now += 1000;
    await quemJoga.enviar({ t: 'lance', uci: 'e2e4' });
    if (eu.cor === 'b') {
      expect(eu.ws.ultimo('lance')).toMatchObject({ uci: 'e2e4', ply: 1 });
      expect(velho.ultimo('estado').ply).toBe(1);
      expect(velho.ultimo('lance')).toBeUndefined();
    } else {
      expect(eu.ws.ultimo('estado').ply).toBe(0);
    }
  });

  it('rating por pool: partida de 10+0 mexe só no pool rápida; o rating antigo (blitz) fica', async () => {
    const s = setup();
    const a = await s.conta('Ana_P1');
    const b = await s.conta('Beto_P1');
    await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '10+0', valendo: true }, b.token)).j.jogoId as string;
    const { jogadores } = await s.ligar(jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((j) => [j.cor, j]));
    for (const [cor, uci] of [['b', 'f2f3'], ['p', 'e7e5'], ['b', 'g2g4'], ['p', 'd8h4']] as const) {
      s.t.now += 2000;
      await porCor[cor].enviar({ t: 'lance', uci });
    }
    const venc = porCor.p.conta as unknown as { token: string };
    const me = (await s.req('GET', '/online/me', undefined, venc.token)).j;
    expect(me.rating).toBe(100);
    expect(me.ratings.blitz).toBe(100);
    expect(me.ratings.rapida).toBeGreaterThan(100);
    expect(me.ratings.bullet).toBe(100);
  });
});

describe('apelido novo e foto de perfil', () => {
  it('troca o apelido: id e token continuam, o novo fica reservado e o antigo não acha mais a conta', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const r = await s.req('POST', '/online/apelido', { apelido: 'Rainha_A' }, a.token);
    expect(r.status).toBe(200);
    expect(r.j.apelido).toBe('Rainha_A');
    expect((await s.req('GET', '/online/me', undefined, a.token)).j.apelido).toBe('Rainha_A');
    // ninguém cria conta com o apelido reservado
    expect((await s.req('POST', '/online/conta', { apelido: 'rainha.a' })).status).toBe(409);
    // outro jogador não pega o mesmo apelido
    expect((await s.req('POST', '/online/apelido', { apelido: 'Rainha_A' }, b.token)).j.codigo).toBe('apelido_em_uso');
    // de novo antes de 7 dias: recusado
    expect((await s.req('POST', '/online/apelido', { apelido: 'Torre_A' }, a.token)).j.codigo).toBe('renomear_cedo');
    // depois de 7 dias pode, e o apelido anterior (reserva) fica livre
    s.t.now += 8 * 86_400_000;
    expect((await s.req('POST', '/online/apelido', { apelido: 'Torre_A' }, a.token)).status).toBe(200);
    s.t.now += 8 * 86_400_000;
    expect((await s.req('POST', '/online/apelido', { apelido: 'Rainha_A' }, b.token)).status).toBe(200);
    // apelido ofensivo recusado
    s.t.now += 8 * 86_400_000;
    expect((await s.req('POST', '/online/apelido', { apelido: 'x' }, a.token)).j.codigo).toBe('apelido_invalido');
  });

  it('avatar pronto e foto para todos (sem trava de idade), e todos veem', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    expect((await s.req('POST', '/online/avatar', { preset: 'rei-azul' }, a.token)).j.avatar).toBe('p:rei-azul');
    expect((await s.req('POST', '/online/avatar', { preset: '../x' }, a.token)).status).toBe(400);
    // PNG mínimo
    const png = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(40).fill(0)));
    // idade não informada: a foto sobe
    const f = await s.req('POST', '/online/avatar', { foto: png }, a.token);
    expect(f.j.avatar).toMatch(/^f:/);
    expect((await s.req('POST', '/online/avatar', { foto: btoa('nao e imagem') }, a.token)).j.codigo).toBe('foto_invalida');
    expect((await s.req('GET', `/online/avatar/${a.id}`, undefined, a.token)).j.foto).toBe(png);
    // outros jogadores (não amigos) também veem a foto
    expect((await s.req('GET', `/online/avatar/${a.id}`, undefined, b.token)).j.foto).toBe(png);
    expect((await s.req('GET', `/online/avatar/${a.id}`)).status).toBe(401);
    // foto de tamanho real (~60 KB, como a que o app gera): antes o limite de 4 KB do corpo recusava
    const jpeg = (n: number) => { let t = '\xff\xd8\xff\xe0'; for (let i = 0; i < n; i++) t += String.fromCharCode(i % 251); return btoa(t); };
    const grande = jpeg(60_000);
    const g = await s.req('POST', '/online/avatar', { foto: grande }, a.token);
    expect(g.status).toBe(200);
    expect(g.j.avatar).toMatch(/^f:/);
    expect((await s.req('GET', `/online/avatar/${a.id}`, undefined, b.token)).j.foto).toBe(grande);
    // acima do limite (150 KB) continua recusada
    const enorme = jpeg(160_000);
    expect((await s.req('POST', '/online/avatar', { foto: enorme }, a.token)).status).toBe(400);
    // sem trava de idade: quem disse ter menos de 13 também põe foto
    await s.req('POST', '/online/social/idade', { maior13: false }, b.token);
    expect((await s.req('POST', '/online/avatar', { foto: png }, b.token)).j.avatar).toMatch(/^f:/);
  });
});

describe('rating entre amigos: desafio valendo com salvaguardas', () => {
  async function jogoDesafio(s: ReturnType<typeof setup>, criador: { token: string }, aceita: { token: string }, valendo = true) {
    s.t.now += 6000; // intervalo mínimo entre desafios
    const d = await s.req('POST', '/online/desafio', { ritmo: '10+0', valendo }, criador.token);
    expect(d.status).toBe(201);
    const r = await s.req('POST', `/online/desafio/${d.j.codigo}`, undefined, aceita.token);
    expect(r.status).toBe(200);
    return { ...(r.j as { jogoId: string; valendo: boolean; limiteRating?: boolean }), codigo: d.j.codigo as string };
  }
  /** 16 meios-lances de espera e o mate do louco: pretas dão mate no 20º meio-lance (o mínimo para valer). */
  const ESPERA = ['a2a3', 'a7a6', 'a3a4', 'a6a5', 'b2b3', 'b7b6', 'b3b4', 'b6b5', 'c2c3', 'c7c6', 'c3c4', 'c6c5', 'b1a3', 'b8a6', 'a1a2', 'a8a7'];
  async function jogar(s: ReturnType<typeof setup>, jogoId: string, a: { id: string }, b: { id: string }, ucis: string[]) {
    const { jogadores } = await s.ligar(jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((j) => [j.cor, j]));
    for (const [i, uci] of ucis.entries()) {
      s.t.now += 2000;
      await porCor[i % 2 === 0 ? 'b' : 'p'].enviar({ t: 'lance', uci });
    }
    return jogadores[0].ws.ultimo('estado');
  }
  const mate = (s: ReturnType<typeof setup>, jogoId: string, a: { id: string }, b: { id: string }) =>
    jogar(s, jogoId, a, b, [...ESPERA, 'f2f3', 'e7e5', 'g2g4', 'd8h4']);

  it('desafio valendo muda o rating; o criador vê valendo no GET', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const j = await jogoDesafio(s, a, b);
    expect(j).toMatchObject({ valendo: true });
    expect(j.limiteRating).toBeUndefined();
    expect((await s.req('GET', `/online/desafio/${j.codigo}`, undefined, a.token)).j).toEqual({ pronto: true, jogoId: j.jogoId, valendo: true });
    const est = await mate(s, j.jogoId, a, b);
    expect(est.fim.motivo).toBe('xeque-mate');
    expect(est.valendo).toBe(true);
    expect(est.fim.rating.p.delta).toBeGreaterThan(0);
  });

  it('mate combinado em poucos lances não vale rating', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const j = await jogoDesafio(s, a, b);
    const est = await jogar(s, j.jogoId, a, b, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    expect(est.fim).toEqual({ resultado: '0-1', motivo: 'xeque-mate', semRating: 'curta' });
  });

  it('no máximo 3 valendo por par/dia: a 4ª vira amistosa e avisa; no dia seguinte volta', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    for (let i = 0; i < 3; i++) {
      const j = await jogoDesafio(s, i % 2 ? b : a, i % 2 ? a : b);
      expect(j.valendo).toBe(true);
      await mate(s, j.jogoId, a, b);
    }
    const quarta = await jogoDesafio(s, a, b);
    expect(quarta).toMatchObject({ valendo: false, limiteRating: true });
    const est = await mate(s, quarta.jogoId, a, b);
    expect(est).toMatchObject({ valendo: false, limiteRating: true });
    expect(est.fim.rating).toBeUndefined();
    // outro par não é afetado
    const c = await s.conta('Caio_C');
    const ac = await jogoDesafio(s, a, c);
    expect(ac.valendo).toBe(true);
    await mate(s, ac.jogoId, a, c);
    // amistosa pedida não gasta nem é marcada
    expect(await jogoDesafio(s, b, c, false)).toMatchObject({ valendo: false });
    s.t.now += 86_400_000;
    expect((await jogoDesafio(s, b, a)).valendo).toBe(true);
  });

  it('desistência antes do 10º lance não vale rating e devolve a vaga do dia', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const j = await jogoDesafio(s, a, b);
    const { jogadores } = await s.ligar(j.jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((x) => [x.cor, x]));
    s.t.now += 1000; await porCor.b.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000; await porCor.p.enviar({ t: 'lance', uci: 'e7e5' });
    await porCor.p.enviar({ t: 'desistir' });
    const fim = jogadores[0].ws.ultimo('estado').fim;
    expect(fim).toEqual({ resultado: '1-0', motivo: 'desistencia', semRating: 'curta' });
    for (const c of [a, b]) {
      const me = (await s.req('GET', '/online/me', undefined, c.token)).j;
      expect(me.rating).toBe(100);
      expect(me.historico[0]).toMatchObject({ valendo: false, delta: 0 });
    }
    // a partida curta não gastou a vaga: ainda cabem 3 valendo
    for (let i = 0; i < 3; i++) {
      const k = await jogoDesafio(s, a, b);
      expect(k.valendo).toBe(true);
      await mate(s, k.jogoId, a, b);
    }
    expect((await jogoDesafio(s, a, b)).limiteRating).toBe(true);
  });

  it('a fila (adversário aleatório) não entra na regra da partida curta', async () => {
    const s = setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, a.token);
    const jogoId = (await s.req('POST', '/online/fila', { ritmo: '3+2', valendo: true }, b.token)).j.jogoId as string;
    const { jogadores } = await s.ligar(jogoId, a, b);
    const porCor = Object.fromEntries(jogadores.map((x) => [x.cor, x]));
    s.t.now += 1000; await porCor.b.enviar({ t: 'lance', uci: 'e2e4' });
    s.t.now += 1000; await porCor.p.enviar({ t: 'lance', uci: 'e7e5' });
    await porCor.p.enviar({ t: 'desistir' });
    const fim = jogadores[0].ws.ultimo('estado').fim;
    expect(fim.semRating).toBeUndefined();
    expect(fim.rating.b.delta).toBeGreaterThan(0);
  });
});
