import { Chess } from 'chess.js';

/** Perda máxima (cp) para ainda contar como acerto ao tentar de novo. */
export const RETRY_OK_LOSS = 50;

export type RetryVerdict = 'melhor' | 'bom' | 'errado';

/** Destinos legais por casa (formato do Board). */
export function legalDests(fen: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  try {
    for (const m of new Chess(fen).moves({ verbose: true })) {
      const l = out.get(m.from) ?? [];
      l.push(m.to);
      out.set(m.from, l);
    }
  } catch { /* FEN ruim: sem lances */ }
  return out;
}

/** Aplica um lance (de, para, promoção) e devolve a nova FEN e o SAN, ou null se for ilegal. */
export function applyMove(fen: string, from: string, to: string, promotion?: string): { fen: string; san: string; uci: string } | null {
  try {
    const c = new Chess(fen);
    const m = c.move({ from, to, promotion });
    return { fen: c.fen(), san: m.san, uci: m.from + m.to + (m.promotion ?? '') };
  } catch { return null; }
}

/**
 * Perda em cp de um lance de reposta, dados o placar do melhor lance (de quem joga, na FEN original)
 * e o placar da posição depois do lance do aluno (do ponto de vista de quem joga DEPOIS, ou seja, o adversário).
 * Nunca negativa.
 */
export function retryLoss(bestScoreMover: number, replyScoreOpponent: number): number {
  return Math.max(0, bestScoreMover - -replyScoreOpponent);
}

/** Veredito da nova tentativa: igual ao melhor lance, perda pequena (< 50 cp) ou errado. */
export function judgeRetry(playedUci: string, bestUci: string | null, lossCp: number | null): RetryVerdict {
  if (bestUci && playedUci.slice(0, 4) === bestUci.slice(0, 4)) return 'melhor';
  if (lossCp !== null && lossCp < RETRY_OK_LOSS) return 'bom';
  return 'errado';
}

/** Retorno do professor para cada veredito. */
export function retryFeedback(v: RetryVerdict, bestSan: string | null): string {
  if (v === 'melhor') return 'Isso! Era exatamente o melhor lance.';
  if (v === 'bom') return 'Muito bom! Não é o primeiro da lista do motor, mas segura a posição.';
  return bestSan ? `Ainda não. Tente outro lance, ou veja o melhor plano (começa com ${bestSan}).` : 'Ainda não. Tente outro lance, ou veja o melhor plano.';
}

export interface PvStep { fen: string; from: string; to: string; san: string }

/** Primeiros `max` lances da variante principal (UCI), parando no primeiro ilegal. */
export function pvSteps(fen: string, pv: string[], max = 5): PvStep[] {
  const out: PvStep[] = [];
  try {
    const c = new Chess(fen);
    for (const u of pv.slice(0, Math.max(0, max))) {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push({ fen: c.fen(), from: m.from, to: m.to, san: m.san });
    }
  } catch { /* para no ilegal */ }
  return out;
}
