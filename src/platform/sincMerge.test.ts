import { describe, expect, it } from 'vitest';
import { hashFoto, mesclarFotos, mesclarIdb, mesclarValor, TS_KEY } from './sincMerge';

describe('mesclarValor', () => {
  it('números: maior; sim/não: OU; listas: união', () => {
    expect(mesclarValor(3, 7, true)).toBe(7);
    expect(mesclarValor(false, true, true)).toBe(true);
    expect(mesclarValor(['a', 'b'], ['b', 'c'], true)).toEqual(['a', 'b', 'c']);
    expect(mesclarValor([{ id: 1, n: 2 }], [{ id: 1, n: 5 }, { id: 2, n: 1 }], true)).toEqual([{ id: 1, n: 5 }, { id: 2, n: 1 }]);
  });
  it('objetos chave a chave; texto: o mais recente', () => {
    expect(mesclarValor({ xp: 10, nome: 'A', so: 1 }, { xp: 30, nome: 'B', outro: 2 }, true)).toEqual({ xp: 30, nome: 'A', so: 1, outro: 2 });
    expect(mesclarValor({ nome: 'A' }, { nome: 'B' }, false)).toEqual({ nome: 'B' });
  });
});

describe('mesclarFotos', () => {
  it('nenhuma chave some; horário mais novo fica', () => {
    const m = mesclarFotos({ 'xt.a': '1', [TS_KEY]: '{"xt.a":5}' }, { 'xt.b': '2', [TS_KEY]: '{"xt.a":3,"xt.b":4}' });
    expect([m['xt.a'], m['xt.b']]).toEqual(['1', '2']);
    expect(JSON.parse(m[TS_KEY])).toEqual({ 'xt.a': 5, 'xt.b': 4 });
  });
  it('preferência: a mais recente vence; empate: a conta', () => {
    const c = { 'xt.color': 'w', [TS_KEY]: '{"xt.color":20}' };
    expect(mesclarFotos({ 'xt.color': 'b', [TS_KEY]: '{"xt.color":10}' }, c)['xt.color']).toBe('w');
    expect(mesclarFotos({ 'xt.color': 'b', [TS_KEY]: '{"xt.color":30}' }, c)['xt.color']).toBe('b');
    expect(mesclarFotos({ 'xt.chesscom.user': 'eu' }, { 'xt.chesscom.user': 'conta' })['xt.chesscom.user']).toBe('conta');
  });
  it('idempotente', () => {
    const c = { 'xt.lessons': '["b"]', 'xt.jornada': '{"xp":9}' };
    const m = mesclarFotos({ 'xt.lessons': '["a"]', 'xt.jornada': '{"xp":5}' }, c);
    expect(hashFoto(mesclarFotos(m, c))).toBe(hashFoto(m));
  });
});

describe('mesclarIdb', () => {
  const bk = (data: Record<string, Record<string, unknown>>) => JSON.stringify({ version: 1, exportedAt: 1, data });
  it('partidas: união; perfil: mais partidas; tema: maior contagem', () => {
    const a = bk({ games: { g1: { id: 'g1' } }, profile: { me: { nome: 'Ana', partidas: 3, ratingEstimado: 900 } }, puzzleStats: { fork: { acertos: 5, erros: 1, atualizadoEm: 10 } } });
    const b = bk({ games: { g2: { id: 'g2' } }, profile: { me: { nome: 'Aluno', partidas: 8, ratingEstimado: 1000 } }, puzzleStats: { fork: { acertos: 2, erros: 4, atualizadoEm: 20 } } });
    const m = JSON.parse(mesclarIdb(a, b)).data;
    expect(Object.keys(m.games).sort()).toEqual(['g1', 'g2']);
    expect(m.profile.me).toMatchObject({ partidas: 8, ratingEstimado: 1000, nome: 'Ana' });
    expect(m.puzzleStats.fork).toMatchObject({ acertos: 5, erros: 4, atualizadoEm: 20 });
  });
});
