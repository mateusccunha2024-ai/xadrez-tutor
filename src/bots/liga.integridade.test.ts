import { describe, expect, it } from 'vitest';
import { BOTS_LIGA, TOTAL_LIGA, idLiga, liberadoAte } from './liga';
import { forcaDoPerfil } from './forca';

describe('Liga de 100 bots: integridade e progressão', () => {
  it('100 bots, ids sequenciais, nomes únicos e ratings crescentes sem saltos grandes', () => {
    expect(BOTS_LIGA).toHaveLength(TOTAL_LIGA);
    BOTS_LIGA.forEach((b, i) => expect(b.id).toBe(idLiga(i + 1)));
    expect(new Set(BOTS_LIGA.map((b) => b.nome)).size).toBe(TOTAL_LIGA);
    for (let i = 1; i < TOTAL_LIGA; i++) {
      const d = BOTS_LIGA[i].rating - BOTS_LIGA[i - 1].rating;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(60);
    }
    expect(BOTS_LIGA[0].rating).toBeLessThanOrEqual(150);
    expect(BOTS_LIGA[TOTAL_LIGA - 1].rating).toBe(3200);
  });
  it('a força efetiva nunca regride e o último bot é o mais forte', () => {
    const f = BOTS_LIGA.map((b) => forcaDoPerfil(b.rating));
    for (let i = 1; i < f.length; i++) {
      expect(f[i].depth).toBeGreaterThanOrEqual(f[i - 1].depth - 0);
      expect(f[i].tolerancia).toBeLessThanOrEqual(f[i - 1].tolerancia);
    }
    const ult = f[TOTAL_LIGA - 1];
    expect(ult.skill).toBe(20);
    expect(ult.depth).toBeGreaterThanOrEqual(20);
    expect(ult.multiPv).toBe(1);
  });
  it('desbloqueio em cadeia preservado', () => {
    expect(liberadoAte(new Set())).toBeGreaterThanOrEqual(1);
    expect(liberadoAte(new Set([1, 2, 3]))).toBeGreaterThan(liberadoAte(new Set()));
  });
});
