import { describe, expect, it } from 'vitest';
import { rotaDoPuzzle, rotaSegura } from './widget';

describe('widget', () => {
  it('rota do puzzle', () => { expect(rotaDoPuzzle('ab12')).toBe('#/train?aba=puzzles&id=ab12&desafio=1'); });
  it('aceita só rotas internas', () => {
    expect(rotaSegura('#/train?aba=puzzles&id=ab12&desafio=1')).toBe('#/train?aba=puzzles&id=ab12&desafio=1');
    expect(rotaSegura('https://x.com')).toBeNull();
    expect(rotaSegura('#/<script>')).toBeNull();
    expect(rotaSegura(5)).toBeNull();
  });
});
