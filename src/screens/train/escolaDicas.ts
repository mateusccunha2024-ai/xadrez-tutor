// Dicas visuais no tabuleiro: casas atacadas pelo adversário. Lógica pura.
import { Chess } from 'chess.js';

const COLS = 'abcdefgh';
/** Casas atacadas pelas peças da cor `por` ('w' ou 'b'). Vazio se a FEN for inválida. */
export function casasAtacadas(fen: string, por: 'w' | 'b'): string[] {
  let g: Chess;
  try { g = new Chess(fen); } catch { return []; }
  const out: string[] = [];
  for (let r = 1; r <= 8; r++) for (const c of COLS) { const sq = `${c}${r}`; if (g.isAttacked(sq as never, por)) out.push(sq); }
  return out;
}
