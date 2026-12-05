import { describe, expect, it } from 'vitest';
import { applyMove, judgeRetry, legalDests, pvSteps, retryFeedback, retryLoss } from './moments';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('momentos-chave', () => {
  it('retryLoss nunca é negativa', () => {
    expect(retryLoss(100, -80)).toBe(20);
    expect(retryLoss(50, -200)).toBe(0);
  });
  it('julga a nova tentativa', () => {
    expect(judgeRetry('e2e4', 'e2e4', 300)).toBe('melhor');
    expect(judgeRetry('d2d4', 'e2e4', 49)).toBe('bom');
    expect(judgeRetry('d2d4', 'e2e4', 50)).toBe('errado');
    expect(judgeRetry('d2d4', 'e2e4', null)).toBe('errado');
    expect(retryFeedback('errado', 'Cf3')).toContain('Cf3');
  });
  it('lances legais e aplicar lance', () => {
    expect(legalDests(START).get('e2')).toEqual(['e3', 'e4']);
    expect(applyMove(START, 'e2', 'e4')?.san).toBe('e4');
    expect(applyMove(START, 'e2', 'e5')).toBeNull();
  });
  it('anima a PV e para no lance ilegal', () => {
    const s = pvSteps(START, ['e2e4', 'e7e5', 'g1f3', 'zzzz', 'a1a2'], 5);
    expect(s.map((x) => x.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(pvSteps(START, ['e2e4', 'e7e5', 'g1f3'], 2)).toHaveLength(2);
  });
});
