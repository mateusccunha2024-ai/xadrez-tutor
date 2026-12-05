// Codificação de entrada lc0 "classic" (112 planos 8x8) a partir de um histórico de FENs.
// Planos: 8 posições de histórico x 13 (6 nossas, 6 deles, 1 repetição) + 8 auxiliares.
// Perspectiva de quem joga: se são as pretas, o tabuleiro é espelhado verticalmente e os lados trocam.

export const PLANES = 112;
const PIECES = 'pnbrqk';

/** Planos de uma FEN: 12 peças (nossas 0-5, deles 6-11) já na perspectiva de `black`. Retorna info auxiliar. */
function decodeFen(fen: string) {
  const [placement, stm, castling, , half] = fen.split(' ');
  const squares: number[] = new Array(64).fill(-1); // índice de plano (0-11) por casa (rank*8+file, rank 0 = rank 1 real)
  const rows = placement.split('/');
  for (let i = 0; i < 8; i++) {
    const rank = 7 - i;
    let file = 0;
    for (const ch of rows[i]) {
      if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
      const white = ch === ch.toUpperCase();
      squares[rank * 8 + file] = PIECES.indexOf(ch.toLowerCase()) + (white ? 0 : 6);
      file++;
    }
  }
  return { squares, whiteToMove: stm === 'w', castling: castling ?? '-', rule50: Number(half ?? 0) };
}

/**
 * history: FENs em ordem cronológica, a última é a posição atual. Usa até as 8 últimas.
 * Retorna Float32Array(112*64).
 */
export function encodePlanes(history: string[]): Float32Array {
  const out = new Float32Array(PLANES * 64);
  const cur = decodeFen(history[history.length - 1]);
  const black = !cur.whiteToMove;
  // Chave de posição (sem contadores) para repetições.
  const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

  for (let h = 0; h < 8; h++) {
    const idx = history.length - 1 - h;
    if (idx < 0) break;
    const fen = history[idx];
    const d = decodeFen(fen);
    const base = h * 13;
    for (let s = 0; s < 64; s++) {
      const p = d.squares[s];
      if (p < 0) continue;
      // Do ponto de vista de quem joga na posição atual: peças de quem joga = "nossas".
      const mine = black ? p >= 6 : p < 6;
      const type = p % 6;
      const plane = base + (mine ? 0 : 6) + type;
      const rank = s >> 3, file = s & 7;
      const r = black ? 7 - rank : rank;
      out[plane * 64 + r * 8 + file] = 1;
    }
    // Repetição: posição já ocorrida antes no histórico visível.
    const k = key(fen);
    for (let j = 0; j < idx; j++) {
      if (key(history[j]) === k) { out.fill(1, (base + 12) * 64, (base + 13) * 64); break; }
    }
  }

  const c = cur.castling;
  const has = (x: string) => c.includes(x);
  const [usK, usQ, thK, thQ] = black ? [has('k'), has('q'), has('K'), has('Q')] : [has('K'), has('Q'), has('k'), has('q')];
  const fill = (plane: number, v: number) => out.fill(v, plane * 64, (plane + 1) * 64);
  if (usQ) fill(104, 1);
  if (usK) fill(105, 1);
  if (thQ) fill(106, 1);
  if (thK) fill(107, 1);
  if (black) fill(108, 1);
  fill(109, cur.rule50);
  fill(111, 1);
  return out;
}
