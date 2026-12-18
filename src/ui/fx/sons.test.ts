import { describe, it, expect } from 'vitest';
import { notasFx, type SomFx } from './sons';
import { notasDoSom } from '../../screens/train/escolaFx';

const SONS: SomFx[] = ['conquista', 'nivel', 'bau', 'combo', 'vs', 'vitoria', 'promocao', 'brilhante', 'mate'];

describe('sons das celebrações', () => {
  it.each(SONS)('%s: 2 a 5 notas, volume baixo, curto e em ordem', (s) => {
    const ns = notasFx(s);
    expect(ns.length).toBeGreaterThanOrEqual(2);
    expect(ns.length).toBeLessThanOrEqual(5);
    for (let i = 0; i < ns.length; i++) {
      expect(ns[i].vol).toBeGreaterThan(0);
      expect(ns[i].vol).toBeLessThanOrEqual(0.15);
      expect(ns[i].dur).toBeGreaterThan(0);
      expect(ns[i].freq).toBeGreaterThan(20);
      if (i > 0) expect(ns[i].inicio).toBeGreaterThanOrEqual(ns[i - 1].inicio);
    }
    const fim = Math.max(...ns.map((x) => x.inicio + x.dur));
    expect(fim).toBeLessThan(1);
  });
  it('sons diferentes entre si', () => {
    const chaves = new Set(SONS.map((s) => JSON.stringify(notasFx(s))));
    expect(chaves.size).toBe(SONS.length);
  });
  it('a Escola continua com os sons dela', () => {
    expect(notasDoSom('acerto')).toHaveLength(2);
    expect(notasDoSom('conclusao')).toHaveLength(4);
  });
});
