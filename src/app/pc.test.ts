import { describe, expect, it } from 'vitest';
import { MENU_PC, destinoDoAtalho } from './pc';

describe('atalhos do computador', () => {
  it('números do menu, letras só no Início e nada durante a partida', () => {
    expect(new Set(MENU_PC.map((m) => m.tecla)).size).toBe(MENU_PC.length);
    expect(destinoDoAtalho('2', '/')).toBe('#/play');
    expect(destinoDoAtalho('B', '/')).toBe('#/bots');
    expect(destinoDoAtalho('b', '/profile')).toBeNull();
    expect(destinoDoAtalho('1', '/play')).toBeNull();
    expect(destinoDoAtalho('1', '/online')).toBeNull();
  });
});
