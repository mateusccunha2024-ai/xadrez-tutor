/** Entrega do PGN à tela de análise (#/review). Ainda não há review/state.ts: usa sessionStorage. */
import type { FinishedGame } from '../../chesscom';

export const REVIEW_KEY = 'xt.review.pgn';

export interface ReviewHandoff {
  pgn: string;
  color: 'white' | 'black' | null;
  fonte: 'chesscom';
  id: string;
  gameRef: { fonte: 'chesscom'; id: string; usuario: string; mes: string };
}

export function gameId(g: FinishedGame): string {
  const m = /\/(\d+)\/?$/.exec(g.url);
  return m ? m[1] : g.url;
}

export function monthOf(endTimeSec: number): string {
  const d = new Date(endTimeSec * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function sendToReview(g: FinishedGame, usuario: string, store: Pick<Storage, 'setItem'> = sessionStorage): ReviewHandoff {
  const id = gameId(g);
  const h: ReviewHandoff = { pgn: g.pgn, color: g.userColor, fonte: 'chesscom', id, gameRef: { fonte: 'chesscom', id, usuario, mes: monthOf(g.endTime) } };
  store.setItem(REVIEW_KEY, JSON.stringify(h));
  return h;
}

export type Outcome = 'win' | 'loss' | 'draw' | 'unknown';

const DRAW = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

export function outcomeFor(g: FinishedGame): Outcome {
  const side = g.userColor === 'white' ? g.white : g.userColor === 'black' ? g.black : null;
  if (!side) return 'unknown';
  if (side.result === 'win') return 'win';
  if (DRAW.has(side.result)) return 'draw';
  return 'loss';
}

export const OUTCOME_LABEL: Record<Outcome, string> = { win: 'Vitória', loss: 'Derrota', draw: 'Empate', unknown: 'Resultado' };

const CLASS_LABEL: Record<string, string> = { rapid: 'Rápida', blitz: 'Blitz', bullet: 'Bullet', daily: 'Diária' };
export function rhythmLabel(c: string): string {
  return CLASS_LABEL[c] ?? c;
}

export function dateLabel(endTimeSec: number): string {
  return new Date(endTimeSec * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
