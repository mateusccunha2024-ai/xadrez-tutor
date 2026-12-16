import { describe, expect, it } from 'vitest';
import { faixaDoRating, todosOsBots } from './MenuBots';
import { opponentKey, opponentRating } from './state';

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

  it('cada bot tem categoria, tem avatar/nome/descrição e a categoria bate com a origem', () => {
    const l = todosOsBots();
    const por = (c: string) => l.filter((b) => b.categoria === c);
    expect(por('personalidades').length).toBeGreaterThanOrEqual(6);
    expect(por('liga')).toHaveLength(100);
    expect(por('stockfish')).toHaveLength(8);
    expect(por('maia').map((b) => b.rating)).toEqual([1100, 1500, 1900]);
    for (const b of l) {
      expect(b.nome.length).toBeGreaterThan(0);
      expect(b.avatar.length).toBeGreaterThan(0);
      expect(b.desc.length).toBeGreaterThan(10);
      expect(b.rating).toBeGreaterThanOrEqual(100);
      expect(b.rating).toBeLessThanOrEqual(3200);
    }
    for (const b of por('liga')) expect(b.n).not.toBeNull();
    for (const b of [...por('personalidades'), ...por('stockfish'), ...por('maia')]) expect(b.n).toBeNull();
    // personagens trazem seu jeito de jogar; Maia e Stockfish também explicam o que são
    for (const b of por('personalidades')) { expect(b.estilo).toBeTruthy(); expect(b.tracos.length).toBeGreaterThan(0); }
    for (const b of [...por('maia'), ...por('stockfish')]) expect(b.tracos.length).toBeGreaterThan(0);
  });

  it('as chaves continuam as de antes (progresso e desbloqueios salvos não quebram)', () => {
    const chaves = new Set(todosOsBots().map((b) => b.key));
    for (const k of ['bot-pipo', 'bot-vera', 'bot-liga-001', 'bot-liga-100', 'sf1', 'sf8', 'maia1100', 'maia1900']) expect(chaves.has(k)).toBe(true);
  });

  it('cada opção do menu aponta para o adversário certo', () => {
    for (const b of todosOsBots()) {
      expect(opponentKey(b.opp)).toBe(b.key);
      expect(opponentRating(b.opp)).toBe(b.rating);
    }
  });
});
