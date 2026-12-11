// L17: "Seus erros viraram puzzles". Converte erros salvos (posição + melhor lance do Stockfish) em puzzles. Lógica pura.
import { Chess } from 'chess.js';
import type { Puzzle } from '../content/puzzles';
import type { TrainingItem } from './srs';

export const PREFIXO_ERRO = 'erro-';
export const MIN_PERDA_CP = 150;

/** Parte do que a análise salva por lance (compatível com MoveReview). */
export interface ErroDeRevisao {
  fenBefore: string;
  bestMoveUci: string | null;
  cpLoss: number;
  uci: string;
  classificacao?: string;
}

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/** Confere que o melhor lance é legal na posição; devolve a cor de quem joga ou null. */
function ladoSeLegal(fen: string, uci: string): 'white' | 'black' | null {
  if (!UCI.test(uci)) return null;
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return m ? (m.color === 'w' ? 'white' : 'black') : null;
  } catch { return null; }
}

export function puzzleDoErro(id: string, fen: string, bestMove: string, themes: string[], rating: number): Puzzle | null {
  const color = ladoSeLegal(fen, bestMove);
  if (!color) return null;
  return { id: `${PREFIXO_ERRO}${id}`, fen, preFen: fen, opponentMove: '', moves: [bestMove], rating, themes: themes.length ? themes : ['seusErros'], color };
}

/** Erros salvos no treino (coleção "mistakes") viram puzzles. Mais recorrentes (lapses) primeiro; sem posições repetidas. */
export function puzzlesDeErros(items: readonly TrainingItem[], ratingBase = 1000, limite = 50): Puzzle[] {
  const vistos = new Set<string>();
  const ordenados = [...items].sort((a, b) => b.lapses - a.lapses || b.criadoEm - a.criadoEm);
  const out: Puzzle[] = [];
  for (const it of ordenados) {
    const chave = it.fen.split(' ').slice(0, 4).join(' ');
    if (vistos.has(chave)) continue;
    const p = puzzleDoErro(it.id, it.fen, it.bestMove, [it.theme], ratingBase + Math.min(300, it.lapses * 50));
    if (!p) continue;
    vistos.add(chave);
    out.push(p);
    if (out.length >= limite) break;
  }
  return out;
}

/** Direto de uma análise: só erros com perda grande e um lance bem melhor que o jogado. */
export function puzzlesDeRevisao(partidaId: string, lances: readonly ErroDeRevisao[], minPerda = MIN_PERDA_CP, ratingBase = 1000): Puzzle[] {
  const out: Puzzle[] = [];
  lances.forEach((l, i) => {
    if (!l.bestMoveUci || l.bestMoveUci === l.uci || l.cpLoss < minPerda) return;
    const p = puzzleDoErro(`${partidaId}-${i}`, l.fenBefore, l.bestMoveUci, ['seusErros'], ratingBase + Math.min(400, Math.round(l.cpLoss / 3)));
    if (p) out.push(p);
  });
  return out;
}

// ---- Fase P4: "erros curados" (revisão espaçada com fim visível) ----
export const CURADOS_KEY = 'xt.errosCurados';
const MAX_CURADOS = 500;
interface KVc { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function lerCurados(s: KVc): string[] {
  try {
    const o = JSON.parse(s.getItem(CURADOS_KEY) ?? '[]') as unknown;
    return Array.isArray(o) ? o.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}

/** Marca um erro como curado (acertou a posição que tinha errado). Cada erro conta uma vez só. */
export function curarErro(s: KVc, id: string): { novo: boolean; total: number } {
  const lista = lerCurados(s);
  if (lista.includes(id)) return { novo: false, total: lista.length };
  const nova = [...lista, id].slice(-MAX_CURADOS);
  try { s.setItem(CURADOS_KEY, JSON.stringify(nova)); } catch { /* sem armazenamento */ }
  return { novo: true, total: nova.length };
}
