import { describe, expect, it } from 'vitest';
import { isTablet } from './device';

describe('detecção de tablet', () => {
  it('celular em pé não é tablet; deitado, só se a janela chegar a 768', () => {
    expect(isTablet({ screenW: 390, screenH: 844, viewportW: 390 })).toBe(false);
    expect(isTablet({ screenW: 740, screenH: 360, viewportW: 740 })).toBe(false);
    expect(isTablet({ screenW: 844, screenH: 390, viewportW: 844 })).toBe(true);
  });
  it('menor lado >= 600 é tablet, em qualquer orientação', () => {
    expect(isTablet({ screenW: 800, screenH: 1280, viewportW: 800 })).toBe(true);
    expect(isTablet({ screenW: 1280, screenH: 800, viewportW: 1280 })).toBe(true);
    expect(isTablet({ screenW: 600, screenH: 960, viewportW: 600 })).toBe(true);
    expect(isTablet({ screenW: 599, screenH: 960, viewportW: 599 })).toBe(false);
  });
  it('janela larga (>= 768) basta, mesmo sem dados de tela', () => {
    expect(isTablet({ screenW: 0, screenH: 0, viewportW: 768 })).toBe(true);
    expect(isTablet({ screenW: 0, screenH: 0, viewportW: 767 })).toBe(false);
  });
});
