// Lógica pura do tabuleiro (testável sem DOM).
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
