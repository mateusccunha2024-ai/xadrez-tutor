import { Chess } from 'chess.js';
import { analyzeGame, type AnalyzerLike, type MoveReview } from '../analysis';

/** Só para testes: gera um MoveReview real com um motor roteirizado. */
export async function reviewOf(
  fen: string,
  played: string,
  best: string,
  /** before: placar de quem joga; after: placar de quem joga DEPOIS do lance (adversário). */
  scores: { before: number; after: number; mateBefore?: number },
): Promise<MoveReview> {
  const c = new Chess(fen);
  const bm = c.move(best);
  const bestUci = bm.from + bm.to + (bm.promotion ?? '');
  const afterFen = (() => {
    const d = new Chess(fen);
    d.move(played);
    return d.fen();
  })();
  const engine: AnalyzerLike = {
    async analyze(f) {
      if (f === fen) {
        return { bestMove: bestUci, scoreCp: scores.mateBefore ? null : scores.before, mate: scores.mateBefore ?? null, pv: [] };
      }
      if (f === afterFen) return { bestMove: null, scoreCp: scores.after, mate: null, pv: [] };
      return { bestMove: null, scoreCp: 0, mate: null, pv: [] };
    },
  };
  const g = await analyzeGame([played], engine, { startFen: fen, depth: 1 });
  return g.lances[0];
}

export const FEN = {
  /** Brancas jogam Ra2?? e a torre fica pendurada para o bispo d5. */
  pendurada: '4k3/8/8/3b4/8/8/8/R3K3 w - - 0 1',
  /** Nf7+ é garfo (rei + torre). */
  garfo: '3k3r/8/8/4N3/8/8/8/4K3 w - - 0 1',
  /** Ra8# é mate em 1. */
  mate: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
  /** Cavalo preto e7 cravado pela torre e1 contra o rei e8. */
  cravada: '4k3/4n3/8/8/8/8/8/4R1K1 b - - 0 1',
};
