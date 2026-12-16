// Regra do lance Brilhante (!!), transparente. Todas as condições precisam valer:
//  1. é o melhor lance do Stockfish ou quase (perda <= OTIMO_MAX_LOSS);
//  2. havia mais de um lance legal;
//  3. a posição não estava já totalmente ganha (win% antes < 90) e o lance não deixa quem jogou pior (win% depois >= 45);
//  4. não é recaptura (capturar de volta na casa onde o adversário acabou de capturar);
//  5. a peça que se moveu (não peão nem rei) pode ser tomada com lucro de 2 pontos ou mais para o adversário,
//     já descontado o que o próprio lance capturou.
import { Chess, type Move, type Square } from 'chess.js';
import { OTIMO_MAX_LOSS } from './classify';
import { PIECE_VALUE } from './tactics';

export const WIN_JA_GANHO = 90;
export const WIN_MIN_DEPOIS = 45;
export const SACRIFICIO_MIN = 2;

/** Ganho material de quem joga ao trocar tudo numa casa (sempre com o atacante mais barato; pode parar). */
export function ganhoNaCasa(chess: Chess, casa: Square): number {
  const capturas = chess.moves({ verbose: true }).filter((m) => m.captured && m.to === casa);
  if (!capturas.length) return 0;
  capturas.sort((a, b) => PIECE_VALUE[a.piece] - PIECE_VALUE[b.piece]);
  const m = capturas[0];
  chess.move({ from: m.from, to: m.to, promotion: m.promotion });
  const ganho = PIECE_VALUE[m.captured!] - ganhoNaCasa(chess, casa);
  chess.undo();
  return Math.max(0, ganho);
}

export interface EntradaBrilhante {
  fenAntes: string;
  uci: string;
  cpLoss: number;
  /** Win% (0..100) de quem jogou. */
  winAntes: number;
  winDepois: number;
  /** Lance anterior do adversário, se houver. */
  anterior: Pick<Move, 'to' | 'captured'> | null;
}

export function ehBrilhante(e: EntradaBrilhante): boolean {
  if (e.cpLoss > OTIMO_MAX_LOSS || e.winAntes >= WIN_JA_GANHO || e.winDepois < WIN_MIN_DEPOIS) return false;
  let chess: Chess, m: Move;
  try {
    chess = new Chess(e.fenAntes);
    if (chess.moves().length < 2) return false;
    m = chess.move({ from: e.uci.slice(0, 2), to: e.uci.slice(2, 4), promotion: e.uci[4] });
  } catch { return false; }
  if (m.piece === 'p' || m.piece === 'k') return false;
  if (m.captured && e.anterior?.captured && e.anterior.to === m.to) return false;
  const tomado = m.captured ? PIECE_VALUE[m.captured] : 0;
  return ganhoNaCasa(chess, m.to) - tomado >= SACRIFICIO_MIN;
}
