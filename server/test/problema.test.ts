import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { diaBR } from '../src/economia/catalogo';
import { PROBLEMAS } from '../src/problema/lista';
import { conferirSolucao, lancesDoJogador, ordenarTempos, problemaDoDia, textoTempo, visaoProblema, type ProblemaDoDia } from '../src/problema/problema';
import { Ranking } from '../src/ranking/ranking';
import { handle, jsonRes, mkDeps, mkEnvOnline, MemDO } from './helpers';

const solucao = (p: ProblemaDoDia) => p.lances.filter((_, i) => i % 2 === 1);

describe('problema do dia: regras puras', () => {
  it('mesmo dia, mesmo problema; dias diferentes mudam', () => {
    expect(problemaDoDia('2026-12-18')).toEqual(problemaDoDia('2026-12-18'));
    const ids = new Set(Array.from({ length: 30 }, (_, i) => problemaDoDia(`2026-12-${String(i + 1).padStart(2, '0')}`).id));
    expect(ids.size).toBeGreaterThan(20);
  });

  it('todos os problemas da lista são válidos e a própria solução passa', () => {
    expect(PROBLEMAS.length).toBeGreaterThanOrEqual(300);
    for (const [id, fen, lances, nivel] of PROBLEMAS) {
      const p: ProblemaDoDia = { dia: 'x', id, fen, lances: lances.split(' '), nivel, tema: '' };
      expect(nivel).toBeGreaterThanOrEqual(800);
      expect([2, 3]).toContain(lancesDoJogador(p));
      expect(conferirSolucao(p, solucao(p)), id).toBe(true);
    }
  });

  it('lance errado, lance a mais ou a menos não passam', () => {
    const p = problemaDoDia('2026-12-18');
    const s = solucao(p);
    expect(conferirSolucao(p, s.slice(0, -1))).toBe(false);
    expect(conferirSolucao(p, [...s, 'a1a2'])).toBe(false);
    expect(conferirSolucao(p, ['a1a1', ...s.slice(1)])).toBe(false);
    expect(conferirSolucao(p, [1, 2] as unknown[])).toBe(false);
  });

  it('último lance: outro mate também vale', () => {
    const p: ProblemaDoDia = { dia: 'x', id: 't', fen: '7k/5ppp/8/8/8/8/8/RR4K1 b - - 0 1', lances: ['h8g8', 'a1a8'], nivel: 900, tema: 'mateIn1' };
    expect(new Chess(p.fen).moves()).toContain('Kg8');
    expect(conferirSolucao(p, ['a1a8'])).toBe(true);
    expect(conferirSolucao(p, ['b1b8'])).toBe(true);
    expect(conferirSolucao(p, ['a1a7'])).toBe(false);
  });

  it('ranking: mais rápido primeiro, sem nome não aparece mas conta a posição', () => {
    const recs = [
      { id: 'a', i: 0, ms: 9000, q: 9000 },
      { id: 'b', i: 0, ms: 4000, q: 4000 },
      { id: 'c', i: 0, ms: 4000, q: 5000 },
      { id: 'd', i: 0 },
    ];
    expect(ordenarTempos(recs).map((r) => r.id)).toEqual(['b', 'c', 'a']);
    const perfis = new Map([['a', { apelido: 'Ana' }], ['c', { apelido: 'Caio' }]]);
    const v = visaoProblema('2026-12-18', recs, perfis, 'a');
    expect(v.total).toBe(3);
    expect(v.top.map((x) => [x.pos, x.apelido])).toEqual([[2, 'Caio'], [3, 'Ana']]);
    expect(v.eu).toEqual({ comecou: true, ms: 9000, pos: 3 });
    expect(visaoProblema('2026-12-18', recs, perfis, 'd').eu).toEqual({ comecou: true, ms: null, pos: null });
    expect(JSON.stringify(v)).not.toContain('"a"');
  });

  it('texto do tempo', () => {
    expect(textoTempo(8400)).toBe('8,4 s');
    expect(textoTempo(42_900)).toBe('42 s');
    expect(textoTempo(185_000)).toBe('3 min 05 s');
    expect(textoTempo(72 * 60_000)).toBe('1 h 12 min');
  });
});

async function setup() {
  const m = mkEnvOnline();
  m.env.RANKING = new MemDO((s) => new Ranking(s, m.env));
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.8.0.${++n % 250}` };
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
  const doConta = (id: string, rota: string, body: unknown) => m.contas.get(id).fetch(`https://conta/${rota}`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json()) as Promise<any>;
  return { ...m, req, conta, doConta };
}

describe('problema do dia: servidor', () => {
  it('tempo contado pelo servidor, Gold só na 1ª vez, ranking com os mais rápidos', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const b = await s.conta('Beto_B');
    const dia = diaBR(s.t.now);
    const p = problemaDoDia(dia);
    const sol = solucao(p);

    // terminar sem abrir: não vale
    expect((await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: sol }, a.token)).j.codigo).toBe('nao_comecou');

    expect((await s.req('POST', '/online/ranking/problema/comecar', {}, a.token)).j).toMatchObject({ dia, ms: null });
    expect((await s.req('POST', '/online/ranking/problema/comecar', {}, b.token)).status).toBe(200);
    // rápido demais (robô): não entra
    expect((await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: sol }, a.token)).j.codigo).toBe('rapido_demais');

    s.t.now += 12_000;
    // abrir de novo não zera o relógio
    await s.req('POST', '/online/ranking/problema/comecar', {}, a.token);
    expect((await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: ['a1a1', ...sol.slice(1)] }, a.token)).j.codigo).toBe('solucao_errada');
    const r1 = await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: sol }, a.token);
    expect(r1.status).toBe(200);
    expect(r1.j).toMatchObject({ ms: 12_000, novo: true, gold: 15 });
    expect(r1.j.visao.eu).toEqual({ comecou: true, ms: 12_000, pos: 1 });
    expect(r1.j.saldo).toBeGreaterThanOrEqual(15);

    s.t.now += 3_000;
    const r2 = await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: sol }, b.token);
    expect(r2.j).toMatchObject({ ms: 15_000, novo: true });
    // de novo: mesmo tempo, sem Gold
    const r3 = await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: sol }, a.token);
    expect(r3.j).toMatchObject({ ms: 12_000, novo: false, gold: 0 });

    const v = (await s.req('GET', '/online/ranking/problema', undefined, b.token)).j;
    expect(v.id).toBe(p.id);
    expect(v.top.map((x: any) => [x.pos, x.apelido])).toEqual([[1, 'Ana_A'], [2, 'Beto_B']]);
    expect(v.eu).toMatchObject({ pos: 2, ms: 15_000 });
    expect(JSON.stringify(v)).not.toContain(a.id);

    // dia antigo não vale
    expect((await s.req('POST', '/online/ranking/problema/terminar', { dia: '2020-01-01', lances: sol }, a.token)).j.codigo).toBe('dia_errado');
  });

  it('conta tirada dos rankings pelo ADM conta na posição, sem nome', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    await s.doConta(a.id, 'rank/adm', { oculto: true });
    const dia = diaBR(s.t.now);
    await s.req('POST', '/online/ranking/problema/comecar', {}, a.token);
    s.t.now += 5_000;
    expect((await s.req('POST', '/online/ranking/problema/terminar', { dia, lances: solucao(problemaDoDia(dia)) }, a.token)).status).toBe(200);
    const v = (await s.req('GET', '/online/ranking/problema', undefined, a.token)).j;
    expect(v.total).toBe(1);
    expect(v.top).toEqual([]);
    expect(v.eu).toMatchObject({ pos: 1 });
  });
});
