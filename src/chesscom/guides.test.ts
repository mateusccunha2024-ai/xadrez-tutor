import { describe, expect, it } from 'vitest';
import { GUIDES, getGuide } from './guides';

describe('guides', () => {
  it('tem os 5 guias', () => expect(GUIDES.map((g) => g.title)).toEqual([
    'Como analisar uma partida terminada', 'Onde ficam os puzzles', 'Como mudar o tema do tabuleiro',
    'Como ver seu histórico', 'Como exportar o PGN',
  ]));
  it('urls em chess.com e seletores marcados', () => {
    for (const g of GUIDES) for (const s of g.steps) {
      expect(s.text.length).toBeGreaterThan(0);
      if (s.url) expect(s.url.startsWith('https://www.chess.com/')).toBe(true);
      if (s.highlightSelector) expect(s.selectorMayChange).toBe(true);
    }
  });
  it('getGuide', () => {
    expect(getGuide('puzzles')?.id).toBe('puzzles');
    expect(getGuide('x')).toBeUndefined();
  });
});
