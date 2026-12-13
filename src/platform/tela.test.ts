import { describe, expect, it } from 'vitest';
import { avisoLiberado, parseTela, telaPadrao } from './tela';

describe('preferências de tela', () => {
  it('valor ruim volta ao padrão e cartão desconhecido sai', () => {
    expect(parseTela(null)).toEqual(telaPadrao());
    expect(parseTela({ rating: 'nao', selos: false, ocultos: ['liga', 'x'] })).toEqual({ ...telaPadrao(), selos: false, ocultos: ['liga'] });
  });
  it('mestre desliga tudo; subchaves separam lances e amigos', () => {
    expect(avisoLiberado('vez', { ...telaPadrao(), avisos: false })).toBe(false);
    expect(avisoLiberado('vez', { ...telaPadrao(), avisoLances: false })).toBe(false);
    expect(avisoLiberado('msg', { ...telaPadrao(), avisoLances: false })).toBe(true);
  });
});
