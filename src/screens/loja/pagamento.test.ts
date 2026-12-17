import { describe, it, expect } from 'vitest';
import { divisaoPagamento, textoDepois, textoPagamento } from './pagamento';

describe('pagamento na Loja do jogo', () => {
  it('gasta os Fragmentos primeiro e completa com Gold', () => {
    expect(divisaoPagamento(250, { gold: 300, fragmentos: 50 })).toEqual({ gold: 200, fragmentos: 50 });
    expect(divisaoPagamento(250, { gold: 0, fragmentos: 500 })).toEqual({ gold: 0, fragmentos: 250 });
    expect(divisaoPagamento(250, { gold: 250, fragmentos: 0 })).toEqual({ gold: 250, fragmentos: 0 });
  });
  it('sem saldo somado, não dá', () => {
    expect(divisaoPagamento(250, { gold: 100, fragmentos: 100 })).toBeNull();
    expect(divisaoPagamento(Number.NaN, { gold: 100, fragmentos: 100 })).toBeNull();
    expect(divisaoPagamento(-1, { gold: 100, fragmentos: 100 })).toBeNull();
  });
  it('textos do modal', () => {
    expect(textoPagamento(250, { gold: 300, fragmentos: 50 })).toBe('Usa 50 Fragmentos e 200 Gold.');
    expect(textoPagamento(250, { gold: 300, fragmentos: 0 })).toBe('Usa 250 Gold.');
    expect(textoPagamento(250, { gold: 100, fragmentos: 100 })).toBe('Faltam 50 para esta compra.');
    expect(textoDepois(250, { gold: 300, fragmentos: 50 })).toBe('Depois da compra: 100 Gold e 0 Fragmentos.');
  });
});
