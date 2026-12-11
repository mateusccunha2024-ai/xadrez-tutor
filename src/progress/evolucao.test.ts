import { describe, expect, it } from 'vitest';
import { fraseEvolucao, mesDe, registrarMes } from './evolucao';

describe('minha evolução', () => {
  it('foto do mês nunca diminui e guarda 12 meses', () => {
    let l = registrarMes([], { mes: '2026-12', estrelas: 10, licoes: 4, selos: 1 });
    l = registrarMes(l, { mes: '2026-12', estrelas: 8, licoes: 5, selos: 1 });
    expect(l).toEqual([{ mes: '2026-12', estrelas: 10, licoes: 5, selos: 1 }]);
    for (let i = 1; i <= 13; i++) l = registrarMes(l, { mes: `2025-${String(i).padStart(2, '0')}`.replace('2025-13', '2025-12'), estrelas: i, licoes: 0, selos: 0 });
    expect(l.length).toBeLessThanOrEqual(12);
    expect(l[l.length - 1].mes).toBe('2026-12');
  });
  it('frase compara com o mês anterior', () => {
    expect(fraseEvolucao([])).toContain('primeiro mês');
    expect(fraseEvolucao([{ mes: '2026-11', estrelas: 5, licoes: 0, selos: 0 }, { mes: '2026-12', estrelas: 9, licoes: 0, selos: 0 }])).toContain('4 estrelas');
    expect(mesDe(new Date(2026, 0, 5))).toBe('2026-01');
  });
});
