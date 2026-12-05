import { Chess } from 'chess.js';
import type { Fato } from './types';

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function material(chess: Chess): { w: number; b: number } {
  const t = { w: 0, b: 0 };
  for (const row of chess.board()) for (const sq of row) if (sq && sq.type !== 'k') t[sq.color] += VAL[sq.type];
  return t;
}

/**
 * Fatos calculados NO SERVIDOR (treino/lição/bot): o cliente não escolhe o que o professor "sabe".
 * Só regras: lances legais, material, xeque, mate em 1 e a descrição do lance do aluno.
 */
export function computeFacts(fen: string, lanceAluno?: string): Fato[] {
  const chess = new Chess(fen);
  const vez = chess.turn() === 'w' ? 'brancas' : 'pretas';
  const m = material(chess);
  const diff = m.w - m.b;
  const mat = diff === 0 ? 'material igual' : `${diff > 0 ? 'brancas' : 'pretas'} com ${Math.abs(diff)} ponto(s) de vantagem`;
  const moves = chess.moves({ verbose: true });
  const fatos: Fato[] = [
    { tipo: 'posicao', texto: `Vez das ${vez}. ${moves.length} lance(s) legal(is). Material: ${mat}.` },
  ];
  if (chess.isCheck()) fatos.push({ tipo: 'xeque', texto: `O rei das ${vez} está em xeque.` });
  if (chess.isCheckmate()) fatos.push({ tipo: 'fim', texto: `Xeque-mate: as ${vez} perderam.` });
  else if (chess.isStalemate()) fatos.push({ tipo: 'fim', texto: 'Empate por afogamento.' });

  let achados = 0;
  for (const mv of moves) {
    if (achados >= 3) break;
    const c2 = new Chess(fen);
    c2.move(mv);
    if (c2.isCheckmate()) {
      achados++;
      fatos.push({ tipo: 'mate-em-1', texto: `As ${vez} têm mate em um lance.`, lance: mv.from + mv.to + (mv.promotion ?? '') });
    }
  }

  if (lanceAluno) {
    const mv = moves.find((x) => x.from + x.to + (x.promotion ?? '') === lanceAluno);
    if (mv) {
      const c2 = new Chess(fen);
      c2.move(mv);
      const extra = [mv.captured ? 'captura' : '', c2.isCheckmate() ? 'dá mate' : c2.isCheck() ? 'dá xeque' : ''].filter(Boolean);
      fatos.push({
        tipo: 'lance-do-aluno',
        texto: `O aluno jogou ${mv.san}${extra.length ? ` (${extra.join(', ')})` : ''}.`,
        lance: lanceAluno,
      });
    }
  }
  return fatos;
}

export function isLegalUci(fen: string, uci: string): boolean {
  try {
    const chess = new Chess(fen);
    return chess.moves({ verbose: true }).some((x) => x.from + x.to + (x.promotion ?? '') === uci);
  } catch {
    return false;
  }
}
