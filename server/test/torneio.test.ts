import { describe, expect, it } from 'vitest';
import { Ranking } from '../src/ranking/ranking';
import { faseDo, novoRec, partidaConta, premioDa, somarPartida, torneioAnterior, torneioAtual, visaoTorneio, type TorneioRec } from '../src/torneio/torneio';
import { FakeWs, handle, jsonRes, mkDeps, mkEnvOnline, MemDO } from './helpers';

// sábado 19/12/2026, 16h em Brasília = 19h UTC
const SAB_16 = Date.UTC(2026, 11, 19, 19);
const MIN = 60_000;

describe('torneio relâmpago: regras puras', () => {
  it('sábado e domingo, das 16h às 17h; resultado final às 17h20', () => {
    const sexta = Date.UTC(2026, 11, 18, 15);
    const t = torneioAtual(sexta);
    expect(t.id).toBe('2026-12-19');
    expect(t.inicio).toBe(SAB_16);
    expect(faseDo(t, sexta)).toBe('antes');
    expect(faseDo(t, SAB_16 + 30 * MIN)).toBe('aberto');
    expect(faseDo(t, SAB_16 + 70 * MIN)).toBe('apurando');
    expect(torneioAtual(SAB_16 + 70 * MIN).id).toBe('2026-12-19');
    // depois do resultado: o próximo é domingo, e o de sábado é o "anterior"
    expect(torneioAtual(SAB_16 + 81 * MIN).id).toBe('2026-12-20');
    expect(torneioAnterior(SAB_16 + 81 * MIN)?.id).toBe('2026-12-19');
    expect(torneioAnterior(SAB_16 + 30 * MIN)?.id).toBe('2026-12-13');
    // domingo à noite: o próximo é o sábado seguinte
    expect(torneioAtual(Date.UTC(2026, 11, 20, 23)).id).toBe('2026-12-26');
  });

  it('só contam partidas curtas valendo, começadas dentro da hora, no fim de semana', () => {
    const t = torneioAtual(SAB_16);
    expect(partidaConta(t, SAB_16 + MIN, '3+0', true, false)).toBe(true);
    expect(partidaConta(t, SAB_16 + MIN, '10+0', true, false)).toBe(false);
    expect(partidaConta(t, SAB_16 + MIN, '3+0', false, false)).toBe(false);
    expect(partidaConta(t, SAB_16 + MIN, '3+0', true, true)).toBe(false);
    expect(partidaConta(t, SAB_16 - MIN, '3+0', true, false)).toBe(false);
    expect(partidaConta(t, SAB_16 + 60 * MIN, '3+0', true, false)).toBe(false);
    const sexta = { id: '2026-12-18', inicio: Date.UTC(2026, 11, 18, 19), fim: Date.UTC(2026, 11, 18, 20), final: Date.UTC(2026, 11, 18, 20, 20) };
    expect(partidaConta(sexta, sexta.inicio + MIN, '3+0', true, false)).toBe(false);
  });

  it('pontos: vitória 2, empate 1, no máximo 2 partidas contra o mesmo adversário', () => {
    const r = novoRec('a', 0, {});
    expect(somarPartida(r, 'b', 1, 1)).toBe(true);
    expect(somarPartida(r, 'b', 0.5, 2)).toBe(true);
    expect(somarPartida(r, 'b', 1, 3)).toBe(false);
    expect(somarPartida(r, 'c', 0, 4)).toBe(true);
    expect(r).toMatchObject({ pts: 3, j: 3, v: 1, e: 1, ult: 2 });
  });

  it('ranking e baús: mais pontos, mais vitórias, quem chegou antes; baú só com 3 partidas', () => {
    const mk = (id: string, pts: number, v: number, j: number, ult: number): TorneioRec => ({ ...novoRec(id, 0, {}), pts, v, j, ult });
    const recs = [mk('a', 6, 3, 4, 50), mk('b', 6, 2, 5, 10), mk('c', 6, 3, 3, 40), mk('d', 2, 1, 1, 5), { ...novoRec('e', 0, {}) }];
    const perfis = new Map([['a', { apelido: 'Ana' }], ['b', { apelido: 'Beto' }], ['c', { apelido: 'Caio' }], ['d', { apelido: 'Duda' }], ['e', { apelido: 'Edu' }]]);
    const v = visaoTorneio(torneioAtual(SAB_16), SAB_16, recs, perfis, 'd');
    expect(v.inscritos).toBe(5);
    expect(v.top.map((x) => x.apelido)).toEqual(['Caio', 'Ana', 'Beto', 'Duda']);
    expect(v.eu).toMatchObject({ entrou: true, pos: 4, premio: null });
    expect(premioDa(1, { j: 3, pts: 6 })).toBe('real');
    expect(premioDa(3, { j: 5, pts: 6 })).toBe('madeira');
    expect(premioDa(2, { j: 2, pts: 4 })).toBeNull();
    expect(premioDa(4, { j: 9, pts: 9 })).toBeNull();
  });
});

function setup() {
  const m = mkEnvOnline();
  m.t.now = SAB_16 - 30 * MIN;
  m.env.RANKING = new MemDO((s) => new Ranking(s, m.env));
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.0.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    return r.j as { id: string; token: string };
  };
  /** joga uma partida valendo: quem perde desiste */
  const partida = async (ritmo: string, venc: { id: string; token: string }, perd: { id: string; token: string }) => {
    await req('POST', '/online/fila', { ritmo, valendo: true }, venc.token);
    const jogoId = (await req('POST', '/online/fila', { ritmo, valendo: true }, perd.token)).j.jogoId as string;
    expect(jogoId).toMatch(/^[a-f0-9]{24}$/);
    const g = m.games.obj(jogoId);
    const d = (await (await m.games.get(jogoId).fetch('https://game/dados', { headers: { 'x-conta': perd.id } })).json()) as any;
    const ws = new FakeWs();
    await g.ligar(ws, d.cor, 1);
    const wv = new FakeWs();
    await g.ligar(wv, d.cor === 'b' ? 'p' : 'b', 1);
    const [wsB, wsP] = d.cor === 'b' ? [ws, wv] : [wv, ws];
    await g.webSocketMessage(wsB, JSON.stringify({ t: 'lance', uci: 'e2e4' }));
    await g.webSocketMessage(wsP, JSON.stringify({ t: 'lance', uci: 'e7e5' }));
    await g.webSocketMessage(ws, JSON.stringify({ t: 'desistir' }));
    m.t.now += 30_000;
  };
  return { ...m, req, conta, partida };
}

describe('torneio relâmpago: servidor', () => {
  it('entra antes, pontua nas partidas da hora, e os 3 primeiros pegam o baú uma vez', async () => {
    const s = setup();
    const [a, b, c, d] = [await s.conta('Ana_A'), await s.conta('Beto_B'), await s.conta('Caio_C'), await s.conta('Duda_D')];
    // antes da hora: partida não conta, mas já dá para entrar
    for (const x of [a, b, c]) expect((await s.req('POST', '/online/ranking/torneio/entrar', {}, x.token)).j.atual.eu.entrou).toBe(true);
    await s.partida('3+0', c, d);
    expect((await s.req('GET', '/online/ranking/torneio', undefined, c.token)).j.atual).toMatchObject({ fase: 'antes', inscritos: 3, eu: { j: 0 } });

    s.t.now = SAB_16 + MIN;
    await s.partida('3+0', a, b); // partida de verdade: Ana 2
    // as outras vão direto ao Ranking, como o Game faz no fim da partida
    let k = 0;
    const fim = (ritmo: string, venc: { id: string }, perd: { id: string }) =>
      s.env.RANKING!.get(s.env.RANKING!.idFromName('global')).fetch('https://ranking/torneio/partida', { method: 'POST', body: JSON.stringify({ jogoId: `j${++k}`, criadoEm: s.t.now, ritmo, bId: venc.id, pId: perd.id, scoreB: 1 }) }).then((r) => r.json()) as Promise<any>;
    expect(await fim('3+2', a, b)).toEqual({ conta: true }); // Ana 4
    expect(await fim('5+0', a, b)).toEqual({ conta: false }); // 3ª contra o mesmo: não conta
    expect(await fim('10+0', a, c)).toEqual({ conta: false }); // ritmo longo
    await fim('1+0', a, c); // Ana 6
    await fim('3+0', c, b); // Caio 2
    expect(await fim('3+0', d, c)).toEqual({ conta: true }); // Duda não entrou: só Caio (perde)
    await fim('3+0', b, c); // Beto 2
    await fim('3+0', b, d); // Beto 4
    k = 0;
    expect(await fim('3+0', b, d)).toEqual({ conta: false }); // mesma partida de novo: ignorada

    const v = (await s.req('GET', '/online/ranking/torneio', undefined, b.token)).j.atual;
    expect(v.fase).toBe('aberto');
    expect(v.top.map((x: any) => [x.pos, x.apelido, x.pts, x.j])).toEqual([[1, 'Ana_A', 6, 3], [2, 'Beto_B', 4, 5], [3, 'Caio_C', 2, 4]]);
    expect(v.eu).toMatchObject({ entrou: true, pos: 2, pts: 4, premio: 'prata' });
    expect(JSON.stringify(v)).not.toContain(a.id);

    // ainda apurando: sem baú
    s.t.now = SAB_16 + 65 * MIN;
    expect((await s.req('POST', '/online/ranking/torneio/bau', {}, a.token)).status).toBe(409);
    expect((await s.req('POST', '/online/ranking/torneio/entrar', {}, d.token)).j.codigo).toBe('torneio_fechado');

    s.t.now = SAB_16 + 90 * MIN;
    const r = await s.req('GET', '/online/ranking/torneio', undefined, a.token);
    expect(r.j.atual.torneio.id).toBe('2026-12-20');
    expect(r.j.anterior.eu).toMatchObject({ pos: 1, premio: 'real', pego: false });
    const p1 = await s.req('POST', '/online/ranking/torneio/bau', {}, a.token);
    expect(p1.j).toMatchObject({ bau: 'real', pos: 1, torneio: '2026-12-19' });
    expect(p1.j.baus).toBeTruthy();
    expect((await s.req('POST', '/online/ranking/torneio/bau', {}, a.token)).status).toBe(409);
    expect((await s.req('POST', '/online/ranking/torneio/bau', {}, c.token)).j.bau).toBe('madeira');
    expect((await s.req('POST', '/online/ranking/torneio/bau', {}, d.token)).status).toBe(409);
    expect((await s.req('GET', '/online/ranking/torneio', undefined, a.token)).j.anterior.eu.pego).toBe(true);
  });
});
