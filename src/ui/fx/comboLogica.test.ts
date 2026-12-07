import { describe, it, expect } from 'vitest';
import { passoCombo, segmentosCombo } from './comboLogica';

describe('combo de puzzles', () => {
  it('conta acertos seguidos e mostra o medidor a partir de 2', () => {
    expect(passoCombo(0, true)).toEqual({ n: 1, perfeito: false, quase: false, medidor: false });
    expect(passoCombo(1, true)).toEqual({ n: 2, perfeito: false, quase: false, medidor: true });
  });
  it('PERFEITO no 3º, 6º, 9º…', () => {
    const perf = [];
    let n = 0;
    for (let i = 0; i < 9; i++) { const p = passoCombo(n, true); n = p.n; if (p.perfeito) perf.push(n); }
    expect(perf).toEqual([3, 6, 9]);
  });
  it('erro zera; "quase" só se havia combo de 2+', () => {
    expect(passoCombo(4, false)).toEqual({ n: 0, perfeito: false, quase: true, medidor: false });
    expect(passoCombo(1, false).quase).toBe(false);
    expect(passoCombo(0, false).quase).toBe(false);
  });
  it('segmentos enchem de 1 a 3 e recomeçam', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(segmentosCombo)).toEqual([0, 1, 2, 3, 1, 2, 3, 1]);
  });
  it('valor inválido não quebra', () => {
    expect(passoCombo(-3, true).n).toBe(1);
  });
});
