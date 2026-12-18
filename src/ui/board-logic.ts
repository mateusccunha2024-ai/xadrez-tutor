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

/** A casa é clara? (a1 é escura; a8 é clara). */
export function isLightSquare(sq: string): boolean {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  return (f + r) % 2 === 1;
}

/**
 * Coordenada desenhada dentro das casas da borda: números na coluna da esquerda, letras na linha de baixo.
 * `n` é a posição (1..8) na lista de rótulos do chessground (rank 1..8 / arquivo a..h, sempre nessa ordem).
 * Retorna a casa onde o rótulo fica e se o texto deve ser CLARO (casa escura) ou ESCURO (casa clara).
 */
export function coordLabel(kind: 'rank' | 'file', n: number, orientation: 'white' | 'black'): { square: string; textLight: boolean } {
  const white = orientation === 'white';
  const square = kind === 'rank'
    ? `${white ? 'a' : 'h'}${n}`
    : `${String.fromCharCode(96 + n)}${white ? 1 : 8}`;
  return { square, textLight: !isLightSquare(square) };
}

/**
 * `transform-origin` de uma peça do chessground para girar/escalar em volta dela mesma.
 * O chessground posiciona a peça com `transform: translate(...)`, e `rotate`/`scale` são aplicados
 * antes dessa translação; por isso a origem precisa ser contada a partir do canto do tabuleiro,
 * em múltiplos do tamanho da peça (100% = uma casa). `ox`/`oy` são o ponto dentro da casa (0..100).
 */
export function origemNaCasa(sq: string, orientation: 'white' | 'black', ox = 50, oy = 50): string {
  const p = squarePos(sq, orientation);
  const col = Math.round(p.left / 12.5);
  const lin = Math.round(p.top / 12.5);
  return `${col * 100 + ox}% ${lin * 100 + oy}%`;
}

type Casa = Parameters<Chess['isAttacked']>[0];

/**
 * Peças penduradas de `cor`: atacadas pelo adversário e sem nenhum defensor (o rei não conta).
 * Para o aviso do modo aprendizado (brilho fraco), não substitui a análise do motor.
 */
export function pecasPenduradas(fen: string, cor: 'white' | 'black'): string[] {
  try {
    const c = new Chess(fen);
    const eu = cor === 'white' ? 'w' : 'b';
    const ele = eu === 'w' ? 'b' : 'w';
    const out: string[] = [];
    for (const row of c.board()) for (const p of row) {
      if (!p || p.color !== eu || p.type === 'k') continue;
      if (c.isAttacked(p.square, ele) && !c.isAttacked(p.square, eu)) out.push(p.square);
    }
    return out;
  } catch { return []; }
}

/** Casas com peça inimiga que a peça em `de` pode capturar agora (lances legais). */
export function alvosDeCaptura(fen: string, de: string): string[] {
  try {
    const c = new Chess(fen);
    const ms = c.moves({ square: de as Casa, verbose: true });
    return [...new Set(ms.filter((m) => m.captured).map((m) => m.to))];
  } catch { return []; }
}

const PAPEL: Record<string, 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Peça que saiu do tabuleiro no lance `de→para` (en passant incluído), para desenhar ela sumindo. */
export function pecaCapturada(antes: string, de: string, para: string): { casa: string; cor: 'white' | 'black'; papel: 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king' } | null {
  const movida = pieceAt(antes, de);
  if (!movida) return null;
  let casa = para;
  let alvo = pieceAt(antes, para);
  if (!alvo && (movida === 'P' || movida === 'p') && de[0] !== para[0]) { casa = para[0] + de[1]; alvo = pieceAt(antes, casa); }
  if (!alvo) return null;
  const corMovida = movida === movida.toUpperCase();
  const corAlvo = alvo === alvo.toUpperCase();
  if (corMovida === corAlvo) return null; // roque do Chess960 ou posição estranha: não é captura
  return { casa, cor: corAlvo ? 'white' : 'black', papel: PAPEL[alvo.toLowerCase()] };
}
