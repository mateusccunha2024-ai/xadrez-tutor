import { describe, expect, it } from 'vitest';
import { BAU_FORJA, forjaveis, podeForjar } from './forja';

describe('forja no app', () => {
  it('conta a cópia da coleção só se ela não estiver presa nem em uso', () => {
    expect(forjaveis(2, false, false)).toBe(3);
    expect(forjaveis(2, true, false)).toBe(2);
    expect(forjaveis(2, false, true)).toBe(2);
    expect(forjaveis(0, false, false)).toBe(1);
  });
  it('pede 3 cópias e não forja Lendário', () => {
    expect(podeForjar('comum', 2, false, false)).toBe(true);
    expect(podeForjar('comum', 2, true, false)).toBe(false);
    expect(podeForjar('mitico', 3, true, false)).toBe(true);
    expect(podeForjar('lendario', 9, false, false)).toBe(false);
  });
  it('baú da cena sobe com a raridade', () => {
    expect(BAU_FORJA.raro).toBe('prata');
    expect(BAU_FORJA.lendario).toBe('mestre');
  });
});
