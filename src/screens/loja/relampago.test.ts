import { describe, expect, it } from 'vitest';
import { descontoPct, relampagoAtiva, textoAte } from './relampago';

describe('oferta relâmpago', () => {
  it('calcula o desconto', () => {
    expect(descontoPct({ preco: 480, precoCheio: 800 })).toBe(40);
    expect(descontoPct({ preco: 5, precoCheio: 0 })).toBe(0);
  });
  it('vale só até o fim da hora', () => {
    const o = { fimEm: '2026-12-17T14:00:00.000Z' };
    expect(relampagoAtiva(o, Date.parse('2026-12-17T13:59:59Z'))).toBe(true);
    expect(relampagoAtiva(o, Date.parse('2026-12-17T14:00:00Z'))).toBe(false);
    expect(relampagoAtiva(null, 0)).toBe(false);
  });
  it('mostra o horário do fim', () => {
    expect(textoAte('2026-12-17T14:00:00.000Z')).toMatch(/^até \d\d:00$/);
    expect(textoAte('lixo')).toBe('');
  });
});
