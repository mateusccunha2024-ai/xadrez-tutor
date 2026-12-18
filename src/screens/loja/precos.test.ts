import { describe, expect, it } from 'vitest';
import { alturas, nomeDia, tendencia } from './precos';

describe('histórico de preço', () => {
  it('tendência compara os 3 últimos dias com os anteriores', () => {
    expect(tendencia([100, null, 100, null, 130, null, null])).toBe('sobe');
    expect(tendencia([100, 100, null, null, null, 80, null])).toBe('desce');
    expect(tendencia([100, null, null, null, null, 102, null])).toBe('estavel');
    expect(tendencia([null, null, null, null, 100, 120, 90])).toBeNull();
    expect(tendencia(undefined)).toBeNull();
  });
  it('alturas seguem o maior preço e dias sem venda ficam vazios', () => {
    expect(alturas([50, null, 100])).toEqual([0.5, null, 1]);
    expect(alturas([1, 1000])[0]).toBe(0.08);
  });
  it('nomeia os dias', () => {
    expect([nomeDia(6), nomeDia(5), nomeDia(0)]).toEqual(['hoje', 'ontem', 'há 6 dias']);
  });
});
