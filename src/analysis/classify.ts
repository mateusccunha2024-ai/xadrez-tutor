import type { Color } from 'chess.js';

/** Limites de classificação (perda em centipeões do ponto de vista de quem jogou). */
export const OTIMO_MAX_LOSS = 10; // praticamente o melhor lance do motor
export const BOM_MAX_LOSS = 50; // < 50 = bom
export const IMPRECISAO_MAX_LOSS = 100; // 50..99 = imprecisão
export const ERRO_MAX_LOSS = 300; // 100..299 = erro; >= 300 = capivarada
/** Valor de mate em centipeões (menos a distância em lances). */
export const MATE_CP = 10000;

export type Classificacao = 'brilhante' | 'otimo' | 'bom' | 'imprecisao' | 'erro' | 'capivarada';

export interface ClassifyOpts {
  /** Havia mate forçado a favor de quem jogou e o lance o desfez. */
  missedMate?: boolean;
  /** Era o único lance bom: se a perda é pequena, é "ótimo". */
  onlyMove?: boolean;
  /** Win% (0..100) de quem jogou antes/depois do lance. Se vierem, evitam punir cp em posição já decidida. */
  winBefore?: number;
  winAfter?: number;
}

/** Placares são limitados a ±CP_CAP: acima disso a posição já está decidida. */
export const CP_CAP = 1000;
/** Win% a partir do qual a posição é "claramente ganha" (≈ +480 cp). */
export const CLEARLY_WON_WIN = 85;
export const CLEARLY_LOST_WIN = 15;

export function classifyMove(cpLossPov: number, opts: ClassifyOpts = {}): Classificacao {
  if (opts.missedMate) return 'capivarada';
  const loss = Math.max(0, cpLossPov);
  // Já ganha depois do lance (ou já perdida antes): no máximo uma imprecisão.
  const decided =
    opts.winBefore !== undefined &&
    opts.winAfter !== undefined &&
    (opts.winAfter >= CLEARLY_WON_WIN || opts.winBefore <= CLEARLY_LOST_WIN);
  if (loss >= ERRO_MAX_LOSS) return decided ? 'imprecisao' : 'capivarada';
  if (loss >= IMPRECISAO_MAX_LOSS) return decided ? 'imprecisao' : 'erro';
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
 * Placares limitados a ±1000 (mate não vira perda de 9000+). Nunca negativa.
 */
export function cpLossFromScores(scoreBeforeWhite: number, scoreAfterWhite: number, mover: Color): number {
  const sign = mover === 'w' ? 1 : -1;
  const cap = (v: number) => Math.max(-CP_CAP, Math.min(CP_CAP, v));
  return Math.max(0, sign * (cap(scoreBeforeWhite) - cap(scoreAfterWhite)));
}
