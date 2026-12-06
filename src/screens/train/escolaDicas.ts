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

/**
 * Escada de dicas do professor (do mais leve ao mais claro). Nunca humilha: cada degrau ensina um hábito.
 * 1 = pensar juntos; 2 = pista; 3 = mostra o lance (a seta) e explica como achar.
 */
export const DICAS_ESCADA = [
  'Vamos pensar juntos. Há peça solta, xeque ou mate? Olhe tudo antes de mexer.',
  'Mais uma pista. Procure o lance que ataca algo ou que resolve uma ameaça.',
  'Sem problema. A seta mostra o lance. Jogue-o e veja por que ele funciona.',
] as const;

/** Texto da dica para o número de erros seguidos (1, 2, 3 ou mais). */
export function textoDica(erros: number): string {
  const i = Math.min(Math.max(Math.trunc(erros), 1), DICAS_ESCADA.length) - 1;
  return DICAS_ESCADA[i];
}
