import type { Color } from 'chess.js';

/** Limites de classificação (perda em centipeões do ponto de vista de quem jogou). */
export const OTIMO_MAX_LOSS = 10; // praticamente o melhor lance do motor
export const BOM_MAX_LOSS = 50; // < 50 = bom
export const IMPRECISAO_MAX_LOSS = 100; // 50..99 = imprecisão
export const ERRO_MAX_LOSS = 300; // 100..299 = erro; >= 300 = capivarada
/** Valor de mate em centipeões (menos a distância em lances). */
export const MATE_CP = 10000;

export type Classificacao = 'otimo' | 'bom' | 'imprecisao' | 'erro' | 'capivarada';

export interface ClassifyOpts {
  /** Havia mate forçado a favor de quem jogou e o lance o desfez. */
  missedMate?: boolean;
  /** Era o único lance bom: se a perda é pequena, é "ótimo". */
  onlyMove?: boolean;
}

export function classifyMove(cpLossPov: number, opts: ClassifyOpts = {}): Classificacao {
  if (opts.missedMate) return 'capivarada';
  const loss = Math.max(0, cpLossPov);
  if (loss >= ERRO_MAX_LOSS) return 'capivarada';
  if (loss >= IMPRECISAO_MAX_LOSS) return 'erro';
  if (loss >= BOM_MAX_LOSS) return 'imprecisao';
  if (loss <= OTIMO_MAX_LOSS || (opts.onlyMove && loss < BOM_MAX_LOSS)) return 'otimo';
  return 'bom';
}

/**
 * Converte placar UCI em centipeões "unificados": mate em N vale ±(10000 − N).
 * `mate` positivo = quem joga dá mate; negativo = leva mate. mate 0 = já está mateado (−MATE_CP).
 */
export function scoreToCp(scoreCp: number | null, mate: number | null): number {
  if (mate !== null) {
    if (mate === 0) return -MATE_CP;
    const v = MATE_CP - Math.abs(mate);
    return mate > 0 ? v : -v;
  }
  return scoreCp ?? 0;
}

/**
 * Perda em cp do ponto de vista de quem jogou.
 * Placares (já unificados via scoreToCp) estão na perspectiva das brancas.
 * Nunca negativa.
 */
export function cpLossFromScores(scoreBeforeWhite: number, scoreAfterWhite: number, mover: Color): number {
  const sign = mover === 'w' ? 1 : -1;
  return Math.max(0, sign * (scoreBeforeWhite - scoreAfterWhite));
}
