// Lógica pura do tabuleiro (testável sem DOM).
import { Chess } from 'chess.js';
export type PromoPiece = 'q' | 'r' | 'b' | 'n';

export const PROMO_CHOICES: { piece: PromoPiece; name: string; glyph: string }[] = [
  { piece: 'q', name: 'Dama', glyph: '♛' },
  { piece: 'r', name: 'Torre', glyph: '♜' },
  { piece: 'b', name: 'Bispo', glyph: '♝' },
  { piece: 'n', name: 'Cavalo', glyph: '♞' },
];

/** Peça (letra do FEN) na casa, ou undefined. */
export function pieceAt(fen: string, sq: string): string | undefined {
  const rows = fen.split(' ')[0].split('/');
  const file = sq.charCodeAt(0) - 97;
  const rank = Number(sq[1]);
  if (file < 0 || file > 7 || !(rank >= 1 && rank <= 8)) return undefined;
  const row = rows[8 - rank];
  if (!row) return undefined;
  let col = 0;
  for (const ch of row) {
    if (ch >= '1' && ch <= '8') {
      col += Number(ch);
    } else {
      if (col === file) return ch;
      col++;
    }
  }
  return undefined;
}

/** O lance from→to é uma promoção de peão? */
export function isPromotion(fen: string, from: string, to: string): boolean {
  const p = pieceAt(fen, from);
  if (!p) return false;
  if (p === 'P') return to[1] === '8';
  if (p === 'p') return to[1] === '1';
  return false;
}

export type ShapeTone = 'green' | 'red' | 'blue' | 'yellow';
export interface ArrowShape { from: string; to: string; tone?: ShapeTone }
export interface SquareShape { square: string; tone?: ShapeTone }

/** Converte setas/destaques para o formato `autoShapes` do chessground. */
export function toAutoShapes(arrows: ArrowShape[] = [], squares: SquareShape[] = []) {
  return [
    ...squares.map((s) => ({ orig: s.square, brush: s.tone ?? 'green' })),
    ...arrows.map((a) => ({ orig: a.from, dest: a.to, brush: a.tone ?? 'green' })),
  ] as any[];
}

/** Descrição textual da avaliação para leitores de tela. */
export function evalDescription(label: string, whitePercent: number): string {
  const side = whitePercent > 55 ? 'vantagem das brancas' : whitePercent < 45 ? 'vantagem das pretas' : 'posição equilibrada';
  return `Avaliação ${label}, ${side}`;
}

export function clampPercent(n: number): number {
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, n));
}

/** Posição de uma casa no tabuleiro, em % (para efeitos desenhados por cima). */
export function squarePos(sq: string, orientation: 'white' | 'black'): { left: number; top: number } {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  return orientation === 'white' ? { left: f * 12.5, top: (7 - r) * 12.5 } : { left: (7 - f) * 12.5, top: r * 12.5 };
}

export type EndMark = { sq: string; kind: 'vence' | 'perde' | 'empate' };
/** Marcas de fim de partida nos reis: mate (coroa no vencedor, # no perdedor) ou empate (½ nos dois). */
export function endMarks(fen: string): EndMark[] {
  try {
    const c = new Chess(fen);
    if (!c.isGameOver()) return [];
    const reis: Record<'w' | 'b', string> = { w: '', b: '' };
    for (const row of c.board()) for (const p of row) if (p && p.type === 'k') reis[p.color] = p.square;
    if (c.isCheckmate()) {
      const perde = c.turn();
      const vence = perde === 'w' ? 'b' : 'w';
      return [{ sq: reis[vence], kind: 'vence' }, { sq: reis[perde], kind: 'perde' }];
    }
    return [{ sq: reis.w, kind: 'empate' }, { sq: reis.b, kind: 'empate' }];
  } catch { return []; }
}
