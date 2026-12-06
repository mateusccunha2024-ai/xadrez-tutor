import { describe, expect, it } from 'vitest';
import { apurarVotos, estadoDuelo, puzzlesValidos, vencedorDuelo, type DueloRec } from '../src/social/duelo';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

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
    return { ...c, api: (metodo: string, path: string, body?: unknown) => req(metodo, `/online/social${path}`, body, c.token), raw: (p: string) => req('GET', p, undefined, c.token) };
  };
  type C = Awaited<ReturnType<typeof conta>>;
  const amigos = async (a: C, b: C) => {
    await a.api('POST', '/amigos/pedir', { codigo: b.apelido });
    await b.api('POST', '/amigos/aceitar', { id: a.id });
  };
  return { m, req, conta, amigos };
}
const P5 = ['aB1', 'cD2', 'eF3', 'gH4', 'iJ5'];
const D = 86_400_000;

describe('duelo de puzzles: regras puras', () => {
  const base = (res: DueloRec['res']): DueloRec => ({ id: 'x', de: 'A', deApelido: 'a', para: 'B', paraApelido: 'b', puzzles: P5, criadoEm: 0, expiraEm: 7 * D, res });
  it('vencedor por acertos, depois por tempo, senão empate', () => {
    expect(vencedorDuelo(base({ A: { acertos: 4, ms: 9000, em: 1 }, B: { acertos: 3, ms: 1000, em: 1 } }))).toBe('A');
    expect(vencedorDuelo(base({ A: { acertos: 3, ms: 9000, em: 1 }, B: { acertos: 3, ms: 8000, em: 1 } }))).toBe('B');
    expect(vencedorDuelo(base({ A: { acertos: 3, ms: 8000, em: 1 }, B: { acertos: 3, ms: 8000, em: 1 } }))).toBeNull();
    expect(vencedorDuelo(base({ A: { acertos: 5, ms: 1, em: 1 } }))).toBeNull();
  });
  it('estado: aguardando, concluído, expirado', () => {
    expect(estadoDuelo(base({}), 1)).toBe('aguardando');
    expect(estadoDuelo(base({}), 7 * D)).toBe('expirado');
    expect(estadoDuelo(base({ A: { acertos: 1, ms: 1, em: 1 }, B: { acertos: 1, ms: 1, em: 1 } }), 8 * D)).toBe('concluido');
  });
  it('valida os 5 ids', () => {
    expect(puzzlesValidos(P5)).toBe(true);
    expect(puzzlesValidos(['a', 'b'])).toBe(false);
    expect(puzzlesValidos([...P5.slice(0, 4), 'aB1'])).toBe(false);
    expect(puzzlesValidos([...P5.slice(0, 4), '../x'])).toBe(false);
  });
});

describe('duelo de puzzles: API', () => {
  it('só entre amigos aceitos', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1');
    const r = await a.api('POST', '/duelos', { id: b.id, puzzles: P5 });
    expect(r.status).toBe(403);
    expect(r.j.codigo).toBe('so_amigos');
  });
  it('rejeita ids inválidos e limita duelos abertos', async () => {
    const s = setup();
    const a = await s.conta('Alfa1');
    const bs = [];
    for (let i = 0; i < 6; i++) { const b = await s.conta(`Beta${i}x`); await s.amigos(a, b); bs.push(b); }
    expect((await a.api('POST', '/duelos', { id: bs[0].id, puzzles: ['x'] })).j.codigo).toBe('puzzles_invalidos');
    for (let i = 0; i < 5; i++) expect((await a.api('POST', '/duelos', { id: bs[i].id, puzzles: P5 })).status).toBe(201);
    expect((await a.api('POST', '/duelos', { id: bs[5].id, puzzles: P5 })).j.codigo).toBe('limite_duelos');
  });
  it('um duelo aberto por amigo', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1');
    await s.amigos(a, b);
    expect((await a.api('POST', '/duelos', { id: b.id, puzzles: P5 })).status).toBe(201);
    expect((await a.api('POST', '/duelos', { id: b.id, puzzles: P5 })).j.codigo).toBe('duelo_repetido');
  });
  it('fluxo: sua vez, resultado só aparece quando os dois terminam, vencedor', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1');
    await s.amigos(a, b);
    const c = await a.api('POST', '/duelos', { id: b.id, puzzles: P5 });
    const id = c.j.id as string;
    expect(c.j.suaVez).toBe(true);
    const lb = (await b.api('GET', '/duelos')).j.duelos[0];
    expect(lb.suaVez).toBe(true);
    expect((await a.api('POST', `/duelos/${id}/resultado`, { acertos: 9, ms: 10 })).j.codigo).toBe('resultado_invalido');
    const r1 = await a.api('POST', `/duelos/${id}/resultado`, { acertos: 4, ms: 60_000 });
    expect(r1.j.estado).toBe('aguardando');
    expect(r1.j.suaVez).toBe(false);
    expect((await a.api('POST', `/duelos/${id}/resultado`, { acertos: 5, ms: 1 })).status).toBe(409);
    const vb = (await b.api('GET', `/duelos/${id}`)).j;
    expect(vb.eleTerminou).toBe(true);
    expect(vb.dele).toBeUndefined();
    const r2 = await b.api('POST', `/duelos/${id}/resultado`, { acertos: 3, ms: 30_000 });
    expect(r2.j.estado).toBe('concluido');
    expect(r2.j.vencedor).toBe('ele');
    expect(r2.j.dele).toEqual({ acertos: 4, ms: 60_000 });
    expect((await a.api('GET', `/duelos/${id}`)).j.vencedor).toBe('eu');
  });
  it('expira em 7 dias', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1');
    await s.amigos(a, b);
    const id = (await a.api('POST', '/duelos', { id: b.id, puzzles: P5 })).j.id as string;
    s.m.t.now += 7 * D + 1000;
    const r = await b.api('POST', `/duelos/${id}/resultado`, { acertos: 1, ms: 1 });
    expect(r.status).toBe(410);
    expect((await b.api('GET', `/duelos/${id}`)).j.estado).toBe('expirado');
  });
  it('terceiros não veem o duelo; /online/avisos traz duelos pendentes', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1'), c = await s.conta('Gama1');
    await s.amigos(a, b);
    const id = (await a.api('POST', '/duelos', { id: b.id, puzzles: P5 })).j.id as string;
    expect((await c.api('GET', `/duelos/${id}`)).status).toBe(404);
    const av = (await b.raw('/online/avisos')).j;
    expect(av.duelos.pendentes).toHaveLength(1);
    expect(av.duelos.pendentes[0].de).toBe('Alfa1');
    expect((await c.raw('/online/avisos')).j.duelos).toBeUndefined();
  });
});

describe('lance da turma', () => {
  const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  it('apuração: mais votado, empate pelo primeiro voto, sem voto = null', () => {
    expect(apurarVotos({}).uci).toBeNull();
    expect(apurarVotos({ a: { uci: 'e2e4', em: 3 }, b: { uci: 'd2d4', em: 1 }, c: { uci: 'e2e4', em: 5 } }).uci).toBe('e2e4');
    expect(apurarVotos({ a: { uci: 'e2e4', em: 3 }, b: { uci: 'd2d4', em: 1 } }).uci).toBe('d2d4');
  });
  it('só amigos; votos validados; apura ao votarem todos; dono escolhe sem votos', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1'), c = await s.conta('Gama1'), x = await s.conta('Estranho1');
    await s.amigos(a, b); await s.amigos(a, c);
    expect((await a.api('POST', '/turma', { convidados: [x.id] })).j.codigo).toBe('so_amigos');
    const t = await a.api('POST', '/turma', { convidados: [b.id, c.id] });
    expect(t.status).toBe(201);
    const id = t.j.id as string;
    expect((await b.api('POST', `/turma/${id}/lance`, { fen: INICIAL })).status).toBe(403);
    expect((await x.api('GET', `/turma/${id}`)).status).toBe(404);
    expect((await a.api('POST', `/turma/${id}/lance`, { fen: INICIAL })).status).toBe(201);
    expect((await a.api('POST', `/turma/${id}/apurar`, {})).j.codigo).toBe('votacao_aberta');
    expect((await b.api('POST', `/turma/${id}/voto`, { n: 1, uci: 'e2e5' })).j.codigo).toBe('lance_invalido');
    expect((await b.api('POST', `/turma/${id}/voto`, { n: 1, uci: 'e2e4' })).status).toBe(200);
    expect((await a.api('POST', `/turma/${id}/voto`, { n: 1, uci: 'e2e4' })).status).toBe(403);
    const v = await c.api('POST', `/turma/${id}/voto`, { n: 1, uci: 'e2e4' });
    expect(v.j.rodada.contagem).toEqual({ e2e4: 2 });
    expect(v.j.rodada.encerravel).toBe(true);
    const ap = await a.api('POST', `/turma/${id}/apurar`, {});
    expect(ap.j.uci).toBe('e2e4');
    expect((await c.api('POST', `/turma/${id}/voto`, { n: 1, uci: 'd2d4' })).j.codigo).toBe('rodada_fechada');
    // nova rodada, ninguém vota: após o prazo o dono escolhe
    await a.api('POST', `/turma/${id}/lance`, { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1' });
    s.m.t.now += 121_000;
    expect((await b.api('POST', `/turma/${id}/voto`, { n: 2, uci: 'e7e5' })).j.codigo).toBe('rodada_fechada');
    const ap2 = await a.api('POST', `/turma/${id}/apurar`, {});
    expect(ap2.j.uci).toBeNull();
    expect(ap2.j.donoEscolhe).toBe(true);
  });
  it('encerrar e expirar', async () => {
    const s = setup();
    const a = await s.conta('Alfa1'), b = await s.conta('Beta1');
    await s.amigos(a, b);
    const id = (await a.api('POST', '/turma', { convidados: [b.id] })).j.id as string;
    expect((await b.api('POST', `/turma/${id}/encerrar`, {})).status).toBe(403);
    expect((await a.api('POST', `/turma/${id}/encerrar`, {})).j.encerrada).toBe(true);
    expect((await a.api('POST', `/turma/${id}/lance`, { fen: INICIAL })).status).toBe(410);
  });
});
