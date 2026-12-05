import { describe, expect, it } from 'vitest';
import { personalidadePorId } from './personalities';
import { BOTS_TREINO, botDoNivel } from './treino';

describe('bots de treino (H3)', () => {
  it('há um bot por nível, com rating crescente na faixa do nível', () => {
    expect(BOTS_TREINO.map((b) => b.nivel)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 1; i < BOTS_TREINO.length; i++) expect(BOTS_TREINO[i].rating).toBeGreaterThanOrEqual(BOTS_TREINO[i - 1].rating);
    expect(botDoNivel(0).nivel).toBe(1);
    expect(botDoNivel(99).nivel).toBe(8);
  });
  it('mistura Stockfish limitado e Maia, e as personalidades existem', () => {
    expect(BOTS_TREINO.some((b) => b.motor === 'maia')).toBe(true);
    expect(BOTS_TREINO.some((b) => b.motor === 'stockfish')).toBe(true);
    for (const b of BOTS_TREINO) {
      if (b.motor === 'persona') expect(personalidadePorId(b.persona!), b.id).toBeTruthy();
      if (b.motor === 'maia') expect([1100, 1500, 1900]).toContain(b.maia);
      expect(b.depth).toBeGreaterThan(0);
    }
  });
});
