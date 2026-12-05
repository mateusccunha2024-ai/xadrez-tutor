import { describe, expect, it } from 'vitest';
import { VISION_KEY, applyScore, displaySquares, endMessage, otherOrientation, parseRecords, pickSquare } from './vision';

describe('visão do tabuleiro', () => {
  it('64 casas; brancas começam em a8, pretas em h1', () => {
    const w = displaySquares('white');
    const b = displaySquares('black');
    expect(w).toHaveLength(64);
    expect(new Set(w).size).toBe(64);
    expect(w[0]).toBe('a8');
    expect(w[63]).toBe('h1');
    expect(b[0]).toBe('h1');
    expect(b[63]).toBe('a8');
  });
  it('pickSquare nunca repete a anterior e cobre os extremos', () => {
    expect(pickSquare('a8', () => 0)).not.toBe('a8');
    expect(pickSquare(null, () => 0)).toBe('a8');
    expect(pickSquare(null, () => 0.999999)).toBe('h1');
    for (let i = 0; i < 200; i++) expect(pickSquare('e4')).not.toBe('e4');
  });
  it('alterna orientação', () => {
    expect(otherOrientation('white')).toBe('black');
    expect(otherOrientation('black')).toBe('white');
  });
  it('parseRecords tolera lixo', () => {
    expect(parseRecords('lixo')).toEqual({ white: 0, black: 0 });
    expect(parseRecords(null)).toEqual({ white: 0, black: 0 });
    expect(parseRecords(JSON.stringify({ white: 12, black: -3 }))).toEqual({ white: 12, black: 0 });
    expect(VISION_KEY).toBe('xt.visao');
  });
  it('applyScore só sobe o recorde da orientação jogada', () => {
    const r = { white: 10, black: 5 };
    expect(applyScore(r, 'white', 10)).toEqual({ records: r, isRecord: false });
    expect(applyScore(r, 'black', 8)).toEqual({ records: { white: 10, black: 8 }, isRecord: true });
  });
  it('mensagem final', () => {
    expect(endMessage(0, 3, false)).toContain('Nenhum');
    expect(endMessage(7, 1, true)).toContain('recorde');
    expect(endMessage(5, 0, false)).toContain('sem errar');
  });
});
