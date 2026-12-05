import { describe, it, expect } from 'vitest';
import { record, errorRate, weakestThemes, HALF_LIFE_DAYS, type ThemeStats } from './weakness';

const DAY = 86400000;
const T0 = Date.UTC(2026, 0, 1);

describe('weakness', () => {
  it('registra acertos e erros', () => {
    let s: Record<string, ThemeStats> = {};
    s = record(s, 'garfo', false, T0);
    s = record(s, 'garfo', true, T0);
    expect(s.garfo.erros).toBe(1);
    expect(s.garfo.acertos).toBe(1);
  });
  it('não muta o original', () => {
    const s = {};
    record(s, 'mate', true, T0);
    expect(s).toEqual({});
  });
  it('decai com meia-vida', () => {
    const s = record({}, 'mate', false, T0);
    const later = record(s, 'mate', true, T0 + HALF_LIFE_DAYS * DAY);
    expect(later.mate.erros).toBeCloseTo(0.5, 5);
    expect(later.mate.acertos).toBeCloseTo(1, 5);
  });
  it('errorRate suavizada, 0.5 sem dados', () => {
    expect(errorRate(undefined, T0)).toBe(0.5);
    const s = record({}, 'x', false, T0).x;
    expect(errorRate(s, T0)).toBeCloseTo(2 / 3, 5);
  });
  it('weakestThemes ordena por taxa de erro', () => {
    let s: Record<string, ThemeStats> = {};
    for (let i = 0; i < 5; i++) s = record(s, 'garfo', false, T0);
    for (let i = 0; i < 5; i++) s = record(s, 'mate', true, T0);
    s = record(s, 'final', true, T0);
    s = record(s, 'final', false, T0);
    expect(weakestThemes(s, 2, T0)).toEqual(['garfo', 'final']);
    expect(weakestThemes(s, 0, T0)).toEqual([]);
    expect(weakestThemes({}, 3, T0)).toEqual([]);
  });
  it('erros antigos pesam menos que recentes', () => {
    let s: Record<string, ThemeStats> = {};
    s = record(s, 'velho', false, T0);
    s = record(s, 'velho', false, T0);
    const now = T0 + 120 * DAY;
    s = record(s, 'novo', false, now);
    s = record(s, 'novo', false, now);
    expect(weakestThemes(s, 1, now)).toEqual(['novo']);
  });
});
