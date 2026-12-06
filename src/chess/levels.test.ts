import { describe, expect, it } from 'vitest';
import { EVAL_DEPTH, HINT_DEPTH, LEVELS } from './levels';

describe('levels', () => {
  it('8 níveis crescentes (5 clássicos + 3 Stockfish)', () => {
    expect(LEVELS).toHaveLength(8);
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].skill).toBeGreaterThan(LEVELS[i - 1].skill);
      expect(LEVELS[i].depth).toBeGreaterThanOrEqual(LEVELS[i - 1].depth);
      expect(LEVELS[i].movetimeMs).toBeGreaterThanOrEqual(LEVELS[i - 1].movetimeMs);
    }
  });
  it('valores válidos e nome do topo', () => {
    for (const l of LEVELS) {
      expect(l.skill).toBeGreaterThanOrEqual(0);
      expect(l.skill).toBeLessThanOrEqual(20);
      expect(l.nome.length).toBeGreaterThan(0);
    }
    expect(LEVELS[4].nome).toBe('Forte (~1500)');
    expect(LEVELS[7].nome).toBe('Stockfish Máximo');
  });
  it('constantes leves', () => {
    expect(HINT_DEPTH).toBeLessThanOrEqual(12);
    expect(EVAL_DEPTH).toBeLessThanOrEqual(12);
  });
});
