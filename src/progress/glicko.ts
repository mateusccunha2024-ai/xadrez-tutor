/**
 * Glicko-1 (artigo "The Glicko System", Mark Glickman), igual ao do servidor (server/src/online/glicko.ts).
 * No app ele serve ao rating de puzzles, que fica no aparelho. Fontes: docs/RATING.md.
 */
export const PISO = 100;
export const RD_MAX = 350;
export const RD_MIN = 30;
export const RD_PROVISORIO = 110;
export const C = 34.6;
export const PERIODO_MS = 7 * 86400_000;

const Q = Math.LN10 / 400;
const g = (rd: number) => 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));

/** RD depois de `ms` sem jogar (sobe com o tempo, até RD_MAX). */
export function rdComTempo(rd: number, ms: number): number {
  if (!(ms > 0)) return rd;
  return Math.min(RD_MAX, Math.sqrt(rd * rd + C * C * (ms / PERIODO_MS)));
}

/** Uma partida (ou um puzzle) contra `op`; score 1/0.5/0. Piso de 100 e RD entre RD_MIN e RD_MAX. */
export function glicko1(eu: { rating: number; rd: number }, op: { rating: number; rd: number }, score: number): { rating: number; rd: number } {
  const gj = g(op.rd);
  const e = 1 / (1 + 10 ** ((-gj * (eu.rating - op.rating)) / 400));
  const d2 = 1 / (Q * Q * gj * gj * e * (1 - e));
  const den = 1 / (eu.rd * eu.rd) + 1 / d2;
  return {
    rating: Math.max(PISO, eu.rating + (Q / den) * gj * (score - e)),
    rd: Math.min(RD_MAX, Math.max(RD_MIN, Math.sqrt(1 / den))),
  };
}
