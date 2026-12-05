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
