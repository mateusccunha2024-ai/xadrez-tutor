import { describe, it, expect } from 'vitest';
import { CALCULO, NIVEIS } from '../../content/escola';
import { temasErrados } from './escolaProva';
import { calculoComoExercicio } from './escolaVisual';
import { calculosVencidos, CALC_MARCA, dominadasDoNivel, estadoVazio, registrarResultado, revisoesVencidas } from './escolaMetodoDados';

const DIA = 86_400_000;

describe('prova reprovada → temas para treinar', () => {
  it('ordena pelos mais errados e ignora acertos', () => {
    expect(temasErrados([
      { tema: 'garfo', ok: false }, { tema: 'cravada', ok: false }, { tema: 'garfo', ok: false },
      { tema: 'mate', ok: true }, { tema: 'espeto', ok: false },
    ], 2)).toEqual(['garfo', 'cravada']);
    expect(temasErrados([{ tema: 'mate', ok: true }])).toEqual([]);
  });
});

describe('cálculo na revisão espaçada', () => {
  const c = CALCULO[0];
  it('erro numa lição de cálculo entra na fila e volta no dia seguinte', () => {
    const t0 = 1_800_000_000_000;
    const e = registrarResultado(estadoVazio(), calculoComoExercicio(c), false, t0);
    expect(e.srs).toHaveLength(1);
    expect(e.srs[0].bestMove).toBe(CALC_MARCA);
    expect(calculosVencidos(e, t0)).toEqual([]);
    expect(calculosVencidos(e, t0 + DIA + 1)).toEqual([c.id]);
    // não aparece como posição de tabuleiro na revisão comum
    expect(revisoesVencidas(e, t0 + DIA + 1)).toEqual([]);
    // acertar na revisão empurra para 3 dias
    const e2 = registrarResultado(e, calculoComoExercicio(c), true, t0 + DIA + 1);
    expect(calculosVencidos(e2, t0 + 2 * DIA)).toEqual([]);
    expect(e2.seq[`calc-${c.id}`]).toBe(1);
  });
});

describe('dominadas por nível', () => {
  it('conta só posições do nível que estão na fila', () => {
    const n = NIVEIS[0];
    const ex = n.licoes[0].exercicios[0];
    let e = registrarResultado(estadoVazio(), ex, false, 0);
    expect(dominadasDoNivel(e, n)).toEqual({ dominadas: 0, total: 1 });
    for (let k = 1; k <= 3; k++) e = registrarResultado(e, ex, true, k * 30 * DIA);
    expect(dominadasDoNivel(e, n)).toEqual({ dominadas: 1, total: 1 });
    expect(dominadasDoNivel(e, NIVEIS[1])).toEqual({ dominadas: 0, total: 0 });
  });
});
