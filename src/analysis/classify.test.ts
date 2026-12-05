import { describe, expect, it } from 'vitest';
import { classifyMove, cpLossFromScores, MATE_CP, scoreToCp } from './classify';

describe('classifyMove', () => {
  it('limites', () => {
    expect(classifyMove(0, {})).toBe('otimo');
    expect(classifyMove(30, {})).toBe('bom');
    expect(classifyMove(49, {})).toBe('bom');
    expect(classifyMove(50, {})).toBe('imprecisao');
    expect(classifyMove(99, {})).toBe('imprecisao');
    expect(classifyMove(100, {})).toBe('erro');
    expect(classifyMove(299, {})).toBe('erro');
    expect(classifyMove(300, {})).toBe('capivarada');
  });
  it('mate perdido e lance único', () => {
    expect(classifyMove(20, { missedMate: true })).toBe('capivarada');
    expect(classifyMove(30, { onlyMove: true })).toBe('otimo');
    expect(classifyMove(-5, {})).toBe('otimo');
  });
});

describe('scores', () => {
  it('mate', () => {
    expect(scoreToCp(null, 3)).toBe(MATE_CP - 3);
    expect(scoreToCp(null, -2)).toBe(-(MATE_CP - 2));
    expect(scoreToCp(null, 0)).toBe(-MATE_CP);
    expect(scoreToCp(120, null)).toBe(120);
  });
  it('perda do ponto de vista de quem jogou', () => {
    expect(cpLossFromScores(100, 20, 'w')).toBe(80);
    expect(cpLossFromScores(-100, -20, 'b')).toBe(80);
    expect(cpLossFromScores(100, 150, 'w')).toBe(0);
    expect(cpLossFromScores(MATE_CP - 3, 0, 'w')).toBe(MATE_CP - 3);
  });
});
