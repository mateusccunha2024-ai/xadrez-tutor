// Mapa dos 1858 índices de política do lc0 -> lances UCI (tabela oficial policy_index.py, em policy-table.ts).
// Perspectiva de quem joga: para as pretas o tabuleiro é espelhado verticalmente (rank r -> 9-r).
// Promoções na tabela do lc0: sufixo q/r/b explícitos; promoção a CAVALO é o lance "puro" (sem sufixo).
// Roque = lance do rei de duas casas (e1g1).
import { LC0_POLICY_INDEX } from './policy-table';

/** Índice -> UCI (perspectiva de quem joga). */
export const POLICY_MOVES: readonly string[] = LC0_POLICY_INDEX;
export const POLICY_SIZE = POLICY_MOVES.length; // 1858

const INDEX = new Map<string, number>();
POLICY_MOVES.forEach((m, i) => INDEX.set(m, i));

/** Espelha verticalmente (rank r -> 9-r) um lance UCI. */
export function mirrorUci(uci: string): string {
  const flip = (c: string) => String(9 - Number(c));
  return uci[0] + flip(uci[1]) + uci[2] + flip(uci[3]) + (uci.length > 4 ? uci[4] : '');
}

/** UCI real (chess.js) -> índice de política. `black` = vez das pretas (espelha). -1 se não existir. */
export function uciToIndex(uci: string, black: boolean): number {
  let m = black ? mirrorUci(uci) : uci;
  if (m.length === 5 && m[4] === 'n') m = m.slice(0, 4); // cavalo = lance sem sufixo no lc0
  return INDEX.get(m) ?? -1;
}

/** Índice -> UCI real (promoção a cavalo sai sem sufixo; quem chama acrescenta 'n' se for promoção de peão). */
export function indexToUci(index: number, black: boolean): string {
  const m = POLICY_MOVES[index];
  return black ? mirrorUci(m) : m;
}
