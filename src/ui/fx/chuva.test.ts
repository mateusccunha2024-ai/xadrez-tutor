import { describe, expect, it } from 'vitest';
import { atrasoMoeda, espalhar, quantasMoedas, tempoSegurar } from './chuva';

describe('chuva de moedas', () => {
  it('quantas moedas: nenhuma sem ganho, de 3 a 10 e crescendo com o valor', () => {
    expect(quantasMoedas(0)).toBe(0);
    expect(quantasMoedas(-5)).toBe(0);
    expect(quantasMoedas(1)).toBe(3);
    expect(quantasMoedas(30)).toBeGreaterThan(quantasMoedas(5));
    expect(quantasMoedas(1_000_000)).toBe(10);
    for (const q of [1, 2, 10, 50, 300, 5000]) {
      expect(quantasMoedas(q)).toBeGreaterThanOrEqual(3);
      expect(quantasMoedas(q)).toBeLessThanOrEqual(10);
    }
  });
  it('espalha em volta da origem, sem sair do raio, e repete igual', () => {
    for (let i = 0; i < 8; i++) {
      const p = espalhar(i, 8);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(46);
      expect(espalhar(i, 8)).toEqual(p);
    }
    expect(espalhar(0, 1)).toEqual({ x: 0, y: 0 });
  });
  it('moedas saem em fila e o saldo espera a primeira chegar', () => {
    expect(atrasoMoeda(1)).toBeGreaterThan(atrasoMoeda(0));
    expect(tempoSegurar(800)).toBe(atrasoMoeda(0) + 800);
  });
});
