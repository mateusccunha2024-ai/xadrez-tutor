import { describe, it, expect } from 'vitest';
import { newProfile, updateRating, kFactor } from './profile';

describe('profile', () => {
  const base = newProfile('Ana', 1000, 1000);
  it('cria perfil', () => {
    expect(base).toMatchObject({ nome: 'Ana', ratingEstimado: 1000, nivelInicial: 1000, partidas: 0 });
    expect(base.id).toBeTruthy();
    expect(newProfile('Bia', 800, 800, 5).criadoEm).toBe(5);
  });
  it('K varia: alto no início, menor depois, mínimo para fortes', () => {
    expect(kFactor(0, 1000)).toBe(40);
    expect(kFactor(29, 1000)).toBe(40);
    expect(kFactor(30, 1000)).toBe(20);
    expect(kFactor(100, 2500)).toBe(10);
  });
  it('vitória contra igual sobe K/2; derrota desce', () => {
    expect(updateRating(base, 1, 1000).ratingEstimado).toBe(1020);
    expect(updateRating(base, 0, 1000).ratingEstimado).toBe(980);
    expect(updateRating(base, 0.5, 1000).ratingEstimado).toBe(1000);
  });
  it('vencer favorito rende mais; incrementa partidas; não muta', () => {
    const p = updateRating(base, 1, 1400);
    expect(p.ratingEstimado).toBeGreaterThan(1020);
    expect(p.partidas).toBe(1);
    expect(base.partidas).toBe(0);
  });
  it('rejeita entradas inválidas', () => {
    expect(() => updateRating(base, 2 as never, 1000)).toThrow();
    expect(() => updateRating(base, 1, NaN)).toThrow();
  });
  it('rating nunca abaixo de 100', () => {
    const low = { ...base, ratingEstimado: 105 };
    expect(updateRating(low, 0, 3000).ratingEstimado).toBeGreaterThanOrEqual(100);
  });
});
