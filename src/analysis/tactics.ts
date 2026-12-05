import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const MATERIAL_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export type TacticalFact =
  | {
      tipo: 'pecaPendurada';
      casas: [Square];
      peca: PieceSymbol;
      cor: Color;
      atacantes: Square[];
      motivo: 'sem-defesa' | 'atacada-por-menor';
    }
  | {
      /** Captura simples, sem afirmar nada sobre defesa. */
      tipo: 'captura';
      casas: [Square];
      peca: PieceSymbol;
      cor: Color;
      atacantes: Square[];
    }
  | {
      tipo: 'garfo';
      /** [casa do garfador, ...casas dos alvos] */
      casas: Square[];
      peca: PieceSymbol;
      lance: string;
      alvos: { casa: Square; peca: PieceSymbol }[];
    }
  | {
      tipo: 'cravada';
      /** [cravador, cravada, alvo atrás] */
      casas: [Square, Square, Square];
      peca: PieceSymbol;
      cor: Color;
      absoluta: boolean;
      cravador: PieceSymbol;
      alvo: PieceSymbol;
    }
  | { tipo: 'mateEm1'; casas: [Square, Square]; peca: PieceSymbol; lance: string }
  | { tipo: 'material'; casas: []; brancas: number; pretas: number; saldo: number };

type Board = ReturnType<Chess['board']>;

function pieces(chess: Chess, color: Color): { square: Square; type: PieceSymbol }[] {
  const out: { square: Square; type: PieceSymbol }[] = [];
  const board: Board = chess.board();
  for (const row of board) for (const p of row) if (p && p.color === color) out.push({ square: p.square, type: p.type });
  return out;
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Cópia da posição com a vez de `color` (sem en passant, que só vale para quem joga de verdade). */
function withTurn(chess: Chess, color: Color): Chess {
  if (chess.turn() === color) return chess;
  const parts = chess.fen().split(' ');
  parts[1] = color;
  parts[3] = '-';
  return new Chess(parts.join(' '));
}

/** Lances LEGAIS de quem joga em `g` que capturam a peça em `square` (inclui en passant). */
function legalCapturesOn(g: Chess, square: Square): Move[] {
  return g.moves({ verbose: true }).filter((m) => {
    if (!m.captured) return false;
    const victim = m.flags.includes('e') ? ((m.to[0] + m.from[1]) as Square) : m.to;
    return victim === square;
  });
}

/** Casas das peças de `by` que podem, legalmente, capturar em `square` (respeita cravadas e xeque). */
function legalAttackers(chess: Chess, square: Square, by: Color): Square[] {
  const g = withTurn(chess, by);
  return [...new Set(legalCapturesOn(g, square).map((m) => m.from))];
}

function isUnsafe(chess: Chess, square: Square, type: PieceSymbol, color: Color): 'sem-defesa' | 'atacada-por-menor' | null {
  const g = withTurn(chess, other(color));
  const caps = legalCapturesOn(g, square);
  if (caps.length === 0) return null;
  const minAtk = Math.min(...caps.map((m) => PIECE_VALUE[m.piece]));
  // Há captura após a qual `color` não consegue retomar? Então a peça está sem defesa.
  for (const m of caps) {
    g.move(m);
    const recapture = g.moves({ verbose: true }).some((r) => r.captured && r.to === m.to);
    g.undo();
    if (!recapture) return 'sem-defesa';
  }
  if (minAtk < PIECE_VALUE[type]) return 'atacada-por-menor';
  return null;
}

/** Peças (não-rei) de `color` atacadas e sem defesa, ou atacadas por peça de menor valor. */
export function hangingPieces(fen: string, color: Color): TacticalFact[] {
  const chess = new Chess(fen);
  const out: TacticalFact[] = [];
  for (const p of pieces(chess, color)) {
    if (p.type === 'k') continue;
    const motivo = isUnsafe(chess, p.square, p.type, color);
    if (motivo) {
      out.push({
        tipo: 'pecaPendurada',
        casas: [p.square],
        peca: p.type,
        cor: color,
        atacantes: legalAttackers(chess, p.square, other(color)),
        motivo,
      });
    }
  }
  return out;
}

/** Lance (SAN ou {from,to,promotion}) que ataca 2+ alvos valiosos (rei, peça maior que o garfador ou peça solta). */
export function forks(
  fen: string,
  move: string | { from: string; to: string; promotion?: string },
): TacticalFact[] {
  const chess = new Chess(fen);
  let m;
  try {
    m = chess.move(move);
  } catch {
    return [];
  }
  const mover = m.color;
  const enemy = other(mover);
  const forker = chess.get(m.to);
  if (!forker || forker.type === 'k') return [];
  const forkerVal = PIECE_VALUE[forker.type];
  // O garfador não pode ser capturado de graça.
  if (isUnsafe(chess, m.to, forker.type, mover)) return [];
  const alvos: { casa: Square; peca: PieceSymbol }[] = [];
  for (const p of pieces(chess, enemy)) {
    if (p.type === 'p') continue;
    if (!chess.attackers(p.square, mover).includes(m.to)) continue;
    const valuable =
      p.type === 'k' ||
      PIECE_VALUE[p.type] > forkerVal ||
      chess.attackers(p.square, enemy).length === 0;
    if (valuable) alvos.push({ casa: p.square, peca: p.type });
  }
  if (alvos.length < 2) return [];
  return [
    {
      tipo: 'garfo',
      casas: [m.to, ...alvos.map((a) => a.casa)],
      peca: forker.type,
      lance: m.san,
      alvos,
    },
  ];
}

const DIRS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
};

const sq = (f: number, r: number): Square => (String.fromCharCode(97 + f) + (r + 1)) as Square;

/** Peças de `color` cravadas por bispo/torre/dama inimigos (absoluta: contra o rei; relativa: contra peça maior ou solta). */
export function pins(fen: string, color: Color): TacticalFact[] {
  const chess = new Chess(fen);
  const out: TacticalFact[] = [];
  for (const s of pieces(chess, other(color))) {
    const dirs = DIRS[s.type];
    if (!dirs) continue;
    const f0 = s.square.charCodeAt(0) - 97;
    const r0 = parseInt(s.square[1], 10) - 1;
    for (const [df, dr] of dirs) {
      let first: { square: Square; type: PieceSymbol } | null = null;
      for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 0 && r < 8; f += df, r += dr) {
        const p = chess.get(sq(f, r));
        if (!p) continue;
        if (p.color !== color) break;
        if (!first) {
          first = { square: sq(f, r), type: p.type };
          continue;
        }
        const absoluta = p.type === 'k';
        const relativa =
          !absoluta &&
          first.type !== 'k' &&
          (PIECE_VALUE[p.type] > PIECE_VALUE[first.type] || chess.attackers(sq(f, r), color).length === 0);
        if (first.type !== 'k' && (absoluta || relativa)) {
          out.push({
            tipo: 'cravada',
            casas: [s.square, first.square, sq(f, r)],
            peca: first.type,
            cor: color,
            absoluta,
            cravador: s.type,
            alvo: p.type,
          });
        }
        break;
      }
    }
  }
  return out;
}

/** O lado a jogar tem mate em 1? Retorna um fato por lance que dá mate. */
export function mateThreat(fen: string): TacticalFact[] {
  const chess = new Chess(fen);
  const out: TacticalFact[] = [];
  for (const m of chess.moves({ verbose: true })) {
    chess.move(m);
    const mate = chess.isCheckmate();
    chess.undo();
    if (mate) out.push({ tipo: 'mateEm1', casas: [m.from, m.to], peca: m.piece, lance: m.san });
  }
  return out;
}

/** Material (P=1,N=B=3,R=5,Q=9). saldo > 0 favorece as brancas. */
export function materialBalance(fen: string): Extract<TacticalFact, { tipo: 'material' }> {
  const chess = new Chess(fen);
  let w = 0;
  let b = 0;
  for (const p of pieces(chess, 'w')) w += MATERIAL_VALUE[p.type];
  for (const p of pieces(chess, 'b')) b += MATERIAL_VALUE[p.type];
  return { tipo: 'material', casas: [], brancas: w, pretas: b, saldo: w - b };
}
