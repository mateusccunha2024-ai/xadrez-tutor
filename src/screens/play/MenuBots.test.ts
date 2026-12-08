import { describe, expect, it } from 'vitest';
import { faixaDoRating, todosOsBots } from './MenuBots';

describe('menu único de bots', () => {
  it('junta personagens, Liga, Stockfish e Maia, do rating 100 ao mais forte', () => {
    const l = todosOsBots();
    expect(l[0].rating).toBe(100);
    expect(l.length).toBeGreaterThan(110);
    for (let i = 1; i < l.length; i++) expect(l[i].rating).toBeGreaterThanOrEqual(l[i - 1].rating);
    expect(new Set(l.map((b) => b.key)).size).toBe(l.length);
    expect(l.some((b) => b.opp.kind === 'stockfish') && l.some((b) => b.opp.kind === 'maia')).toBe(true);
    expect(faixaDoRating(100)).toBe(0);
    expect(faixaDoRating(3200)).toBe(9);
  });
});
