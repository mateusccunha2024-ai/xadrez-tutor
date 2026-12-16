import { Chess, type Color, type Move } from 'chess.js';
import { ehDeLivro } from './livro';
import { classifyMove, CLEARLY_WON_WIN, cpLossFromScores, MATE_CP, scoreToCp, type Classificacao } from './classify';
import { forks, hangingPieces, type TacticalFact } from './tactics';
import { ehBrilhante } from './brilhante';

/** O Engine real satisfaz este contrato. Placar do ponto de vista de quem joga na FEN. */
export interface AnalyzerLike {
  analyze(
    fen: string,
    opts: { depth?: number },
  ): Promise<{ bestMove: string | null; scoreCp: number | null; mate: number | null; pv: string[] }>;
}

export interface ReviewOptions {
  /** Profundidade da análise (padrão 12). */
  depth?: number;
  /** FEN inicial, se a partida não começar da posição padrão (só para lista de lances). */
  startFen?: string;
  /** Chamado após cada posição analisada: (feitas, total). */
  onProgress?: (done: number, total: number) => void;
}

export interface MoveReview {
  ply: number; // 1-based
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  cor: Color;
  /** Placar na perspectiva das brancas, em cp unificados (mate = ±(10000 − N)). */
  scoreBefore: number;
  scoreAfter: number;
  /** Mate em N na perspectiva das brancas (negativo = pretas dão mate), ou null. */
  mateBefore: number | null;
  mateAfter: number | null;
  cpLoss: number;
  classificacao: Classificacao;
  /** Lance de livro (teoria de abertura): nunca conta como erro. */
  livro?: boolean;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  fatos: {
    /** Peças de quem jogou que ficaram penduradas por causa do lance (novas). */
    deixouPendurado: TacticalFact[];
    /** O que o melhor lance fazia: garfo, peças adversárias soltas, captura. */
    melhorLanceGanhava: TacticalFact[];
  };
}

export interface ReviewSummary {
  /** Precisão 0..100 por cor (fórmula estilo Lichess; veja accuracyFromWinPercent / aggregateAccuracy). */
  precisao: { w: number; b: number };
  contagem: Record<Color, Record<Classificacao, number>>;
  /** Win% das brancas: índice 0 = posição inicial, i = depois do lance i. */
  curvaVantagem: number[];
  /** As 3 maiores perdas (por cp). */
  momentosChave: MoveReview[];
}

export interface GameReview {
  lances: MoveReview[];
  resumo: ReviewSummary;
}

/**
 * Win% (Lichess): 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1), cp limitado a ±1000.
 * Perspectiva das brancas.
 */
export function winPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/**
 * Precisão de um lance (Lichess): 103.1668 * exp(-0.04354 * (winAntes - winDepois)) - 3.1669,
 * com win% do ponto de vista de quem jogou, limitada a 0..100.
 * (Omitimos o bônus de +1 de incerteza do Lichess.)
 */
export function accuracyFromWinPercent(winBefore: number, winAfter: number): number {
  const v = 103.1668 * Math.exp(-0.04354 * (winBefore - winAfter)) - 3.1669;
  return Math.max(0, Math.min(100, v));
}

/**
 * Precisão da partida por cor: média entre a média aritmética e a média harmônica das precisões
 * dos lances (a harmônica pune lances ruins isolados; Lichess usa média ponderada + harmônica).
 */
export function aggregateAccuracy(accs: number[]): number {
  if (accs.length === 0) return 100;
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(0.5, b), 0);
  return Math.max(0, Math.min(100, (mean + harm) / 2));
}

interface Pos {
  bestMove: string | null;
  /** Perspectiva das brancas, unificado. */
  cp: number;
  mateW: number | null;
}

function terminalPos(chess: Chess): Pos | null {
  if (chess.isCheckmate()) {
    // Quem joga está mateado.
    return { bestMove: null, cp: chess.turn() === 'w' ? -MATE_CP : MATE_CP, mateW: 0 };
  }
  if (chess.isDraw() || chess.isStalemate()) return { bestMove: null, cp: 0, mateW: null };
  return null;
}

function uciOf(m: { from: string; to: string; promotion?: string }): string {
  return m.from + m.to + (m.promotion ?? '');
}

function parseMoves(input: string | string[], startFen?: string): { chess: Chess; moves: Move[] } {
  const chess = new Chess(startFen);
  if (typeof input === 'string') {
    chess.loadPgn(input);
  } else {
    for (const mv of input) {
      const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/.exec(mv);
      if (uci) chess.move({ from: mv.slice(0, 2), to: mv.slice(2, 4), promotion: mv[4] });
      else chess.move(mv);
    }
  }
  return { chess, moves: chess.history({ verbose: true }) };
}

function sameFactKey(f: TacticalFact): string {
  return f.tipo + ':' + f.casas.join(',');
}

/** Analisa a partida lance a lance. N lances => N+1 análises (a posição final é analisada uma vez). */
export async function analyzeGame(
  pgnOrMoves: string | string[],
  engine: AnalyzerLike,
  opts: ReviewOptions = {},
): Promise<GameReview> {
  const depth = opts.depth ?? 12;
  const { chess: parsed, moves } = parseMoves(pgnOrMoves, opts.startFen);
  const header = parsed.getHeaders?.() as Record<string, string> | undefined;
  const initialFen = header?.FEN ?? opts.startFen ?? new Chess().fen();

  // Posições: fens[0] = inicial, fens[i] = depois do lance i.
  const fens: string[] = [initialFen];
  for (const m of moves) fens.push(m.after);
  const total = fens.length;

  const positions: Pos[] = [];
  for (let i = 0; i < total; i++) {
    const chess = new Chess(fens[i]);
    const term = terminalPos(chess);
    if (term) {
      positions.push(term);
    } else {
      const r = await engine.analyze(fens[i], { depth });
      const sign = chess.turn() === 'w' ? 1 : -1;
      positions.push({
        bestMove: r.bestMove,
        cp: sign * scoreToCp(r.scoreCp, r.mate),
        mateW: r.mate === null ? null : sign * r.mate,
      });
    }
    opts.onProgress?.(i + 1, total);
  }

  const lances: MoveReview[] = moves.map((m, idx) => {
    const before = positions[idx];
    const after = positions[idx + 1];
    const uci = uciOf(m);
    const isBest = before.bestMove === uci;
    const sign = m.color === 'w' ? 1 : -1;
    const livro = ehDeLivro(fens[idx + 1], idx + 1);
    const cpLoss = isBest || livro ? 0 : cpLossFromScores(before.cp, after.cp, m.color);
    const povMateBefore = before.mateW !== null && before.mateW !== 0 ? sign * before.mateW : null;
    const hadMate = povMateBefore !== null && povMateBefore > 0;
    const povAfter = sign * after.cp;
    const winB = winPercent(sign * before.cp);
    const winA = winPercent(povAfter);
    // Mate perdido só conta se era curto (≤ 4) e a posição deixou de ser claramente ganha.
    const missedMate =
      !isBest && hadMate && povMateBefore! <= 4 && winA < CLEARLY_WON_WIN;
    let classificacao: Classificacao = livro ? 'otimo' : classifyMove(cpLoss, { missedMate, winBefore: winB, winAfter: winA });
    if (!livro && classificacao === 'otimo' && ehBrilhante({ fenAntes: fens[idx], uci, cpLoss, winAntes: winB, winDepois: winA, anterior: idx > 0 ? moves[idx - 1] : null })) classificacao = 'brilhante';

    let bestMoveSan: string | null = null;
    const melhorLanceGanhava: TacticalFact[] = [];
    if (before.bestMove) {
      const c = new Chess(fens[idx]);
      try {
        const bm = c.move({
          from: before.bestMove.slice(0, 2),
          to: before.bestMove.slice(2, 4),
          promotion: before.bestMove[4],
        });
        bestMoveSan = bm.san;
        if (!isBest) {
          melhorLanceGanhava.push(...forks(fens[idx], bm.san));
          const opp: Color = m.color === 'w' ? 'b' : 'w';
          const hadBefore = new Set(hangingPieces(fens[idx], opp).map(sameFactKey));
          melhorLanceGanhava.push(...hangingPieces(c.fen(), opp).filter((f) => !hadBefore.has(sameFactKey(f))));
          if (bm.captured && !melhorLanceGanhava.length) {
            // Defensores reais: quem pode retomar na casa depois da captura (lances legais).
            const recapturas = c.moves({ verbose: true }).filter((r) => r.captured && r.to === bm.to);
            if (recapturas.length === 0) {
              melhorLanceGanhava.push({
                tipo: 'pecaPendurada',
                casas: [bm.to],
                peca: bm.captured,
                cor: opp,
                atacantes: [bm.from],
                motivo: 'sem-defesa',
              });
            } else {
              melhorLanceGanhava.push({
                tipo: 'captura',
                casas: [bm.to],
                peca: bm.captured,
                cor: opp,
                atacantes: [bm.from],
              });
            }
          }
        }
      } catch {
        bestMoveSan = null;
      }
    }

    const hadHanging = new Set(hangingPieces(fens[idx], m.color).map(sameFactKey));
    const deixouPendurado = hangingPieces(fens[idx + 1], m.color).filter((f) => !hadHanging.has(sameFactKey(f)));

    return {
      ply: idx + 1,
      san: m.san,
      uci,
      fenBefore: fens[idx],
      fenAfter: fens[idx + 1],
      cor: m.color,
      scoreBefore: before.cp,
      scoreAfter: after.cp,
      mateBefore: before.mateW,
      mateAfter: after.mateW,
      cpLoss,
      classificacao,
      ...(livro ? { livro: true } : {}),
      bestMoveUci: before.bestMove,
      bestMoveSan,
      fatos: { deixouPendurado, melhorLanceGanhava },
    };
  });

  return { lances, resumo: summarize(lances, positions) };
}

function summarize(lances: MoveReview[], positions: Pos[]): ReviewSummary {
  const empty = (): Record<Classificacao, number> => ({ brilhante: 0, otimo: 0, bom: 0, imprecisao: 0, erro: 0, capivarada: 0 });
  const contagem = { w: empty(), b: empty() };
  const accs: Record<Color, number[]> = { w: [], b: [] };
  for (const l of lances) {
    contagem[l.cor][l.classificacao]++;
    const wb = winPercent(l.scoreBefore);
    const wa = winPercent(l.scoreAfter);
    accs[l.cor].push(l.cor === 'w' ? accuracyFromWinPercent(wb, wa) : accuracyFromWinPercent(100 - wb, 100 - wa));
  }
  const momentosChave = [...lances]
    .filter((l) => l.cpLoss > 0)
    .sort((a, b) => b.cpLoss - a.cpLoss)
    .slice(0, 3);
  return {
    precisao: { w: aggregateAccuracy(accs.w), b: aggregateAccuracy(accs.b) },
    contagem,
    curvaVantagem: positions.map((p) => winPercent(p.cp)),
    momentosChave,
  };
}
