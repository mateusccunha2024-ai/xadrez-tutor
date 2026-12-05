import { describe, expect, it } from 'vitest';
import { evalBarPercent, formatEval, toWhitePerspective } from './eval';

describe('eval', () => {
  it('perspectiva das brancas', () => {
    expect(toWhitePerspective({ scoreCp: 50, mate: null }, 'b')).toEqual({ scoreCp: -50, mate: null });
    expect(toWhitePerspective({ scoreCp: null, mate: 3 }, 'b')).toEqual({ scoreCp: null, mate: -3 });
    expect(toWhitePerspective({ scoreCp: 50, mate: null }, 'w')).toEqual({ scoreCp: 50, mate: null });
  });
  it('barra', () => {
    expect(evalBarPercent(0, null)).toBe(50);
    expect(evalBarPercent(null, null)).toBe(50);
    expect(evalBarPercent(null, 3)).toBe(100);
    expect(evalBarPercent(null, -1)).toBe(0);
    expect(evalBarPercent(200, null)).toBeGreaterThan(evalBarPercent(100, null));
    expect(evalBarPercent(-200, null)).toBeLessThan(50);
    expect(evalBarPercent(100000, null)).toBeLessThanOrEqual(100);
    expect(evalBarPercent(300, null) + evalBarPercent(-300, null)).toBeCloseTo(100);
  });
  it('formato', () => {
    expect(formatEval(130, null)).toBe('+1.3');
    expect(formatEval(-50, null)).toBe('-0.5');
    expect(formatEval(0, null)).toBe('0.0');
    expect(formatEval(2, null)).toBe('0.0');
    expect(formatEval(null, 3)).toBe('M3');
    expect(formatEval(null, -2)).toBe('-M2');
  });
});

import { evalBarPercent as bar, formatEval as fmt, toWhitePerspective as tw } from './eval';

describe('eval bordas extras', () => {
  it('mate 0 (já está em mate/afogado) = 50 na barra; formatEval M0', () => {
    expect(bar(null, 0)).toBe(50);
    expect(fmt(null, 0)).toBe('M0');
  });
  it('placar nulo e valores extremos ficam em 0..100', () => {
    expect(bar(null, null)).toBe(50);
    expect(bar(100000, null)).toBeLessThanOrEqual(100);
    expect(bar(-100000, null)).toBeGreaterThanOrEqual(0);
    expect(bar(0, null)).toBe(50);
  });
  it('formatEval: nulo, -0 e arredondamento pequeno', () => {
    expect(fmt(null, null)).toBe('0.0');
    expect(fmt(-4, null)).toBe('0.0');
    expect(fmt(4, null)).toBe('0.0');
    expect(fmt(130, null)).toBe('+1.3');
    expect(fmt(-50, null)).toBe('-0.5');
  });
  it('toWhitePerspective com pretas inverte e preserva nulos', () => {
    expect(tw({ scoreCp: 30, mate: null }, 'b')).toEqual({ scoreCp: -30, mate: null });
    expect(tw({ scoreCp: null, mate: 2 }, 'b')).toEqual({ scoreCp: null, mate: -2 });
    expect(tw({ scoreCp: 30, mate: null }, 'w')).toEqual({ scoreCp: 30, mate: null });
  });
});
