import { describe, expect, it } from 'vitest';
import { contagemOrdenada, diasRestantes, duelosSuaVez, escolherPuzzlesDuelo, formatarTempo, lancesLegaisUci, puzzlesDoDuelo, segundosRestantes, textoDuelo, uciParaSan, type DueloVisao } from './duelo';

const pool = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}x`, rating: 600 + i * 25, moves: ['a', 'b'] }));
const base: DueloVisao = { id: 'x', estado: 'aguardando', puzzles: [], expiraEm: 3 * 86_400_000, criadoEm: 0, desafiante: true, outro: { id: 'o', apelido: 'Ana' }, suaVez: true, eleTerminou: false };

describe('duelo de puzzles (cliente)', () => {
  it('escolhe 5 puzzles diferentes, dificuldade crescente', () => {
    const r = escolherPuzzlesDuelo(pool, () => 0.3);
    expect(r).toHaveLength(5);
    expect(new Set(r.map((p) => p.id)).size).toBe(5);
    for (let i = 1; i < 5; i++) expect(r[i].rating).toBeGreaterThanOrEqual(r[i - 1].rating);
  });
  it('resolve os ids na ordem, ou null se faltar algum', () => {
    expect(puzzlesDoDuelo(pool, ['p3x', 'p1x'])?.map((p) => p.id)).toEqual(['p3x', 'p1x']);
    expect(puzzlesDoDuelo(pool, ['p3x', 'nao'])).toBeNull();
  });
  it('textos de estado', () => {
    expect(textoDuelo(base, 0)).toBe('Sua vez · 3 dias');
    expect(textoDuelo({ ...base, suaVez: false }, 0)).toBe('Esperando Ana · 3 dias');
    expect(textoDuelo({ ...base, estado: 'expirado' })).toBe('Expirou');
    expect(textoDuelo({ ...base, estado: 'concluido', vencedor: 'eu', meu: { acertos: 4, ms: 1 }, dele: { acertos: 2, ms: 1 } })).toBe('Você venceu (4 a 2)');
    expect(textoDuelo({ ...base, estado: 'concluido', vencedor: 'empate' })).toBe('Empate');
    expect(duelosSuaVez([base, { ...base, suaVez: false }])).toBe(1);
  });
  it('tempo e prazo', () => {
    expect(formatarTempo(125_000)).toBe('2:05');
    expect(diasRestantes(86_400_000 * 2 + 1, 0)).toBe(3);
    expect(segundosRestantes(10_500, 0)).toBe(11);
    expect(segundosRestantes(0, 5000)).toBe(0);
  });
});

describe('lance da turma (cliente)', () => {
  it('contagem ordenada e SAN', () => {
    expect(contagemOrdenada({ d2d4: 1, e2e4: 3 })[0]).toEqual({ uci: 'e2e4', n: 3 });
    const ini = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(uciParaSan(ini, 'g1f3')).toBe('Nf3');
    expect(uciParaSan(ini, 'zzzz')).toBe('zzzz');
    expect(lancesLegaisUci(ini)).toHaveLength(20);
  });
});
