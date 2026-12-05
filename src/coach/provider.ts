import { Chess, type Square } from 'chess.js';
import { explainPosition, explainReview } from './explain';
import type { CoachContext, CoachMessage } from './types';

export interface CoachProvider {
  explain(ctx: CoachContext): Promise<CoachMessage[]>;
}

/** Professor sem internet: determinístico, só usa fatos calculados. */
export class OfflineCoach implements CoachProvider {
  async explain(ctx: CoachContext): Promise<CoachMessage[]> {
    return ctx.review ? explainReview(ctx.review, ctx.seed ?? 0) : explainPosition(ctx.fen, ctx.aluno, ctx.seed ?? 0);
  }
}

const SQUARE = /^[a-h][1-8]$/;
// Lances em SAN que dá para distinguir de casas soltas: peça maiúscula, roque ou captura de peão.
const SAN_TOKEN = /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?)/g;

const uci4 = (u: string): string => u.slice(0, 4);

/**
 * Filtra a resposta de um provedor externo: remove setas ilegais ou não permitidas, casas inválidas
 * e frases que citam lances ilegais/não permitidos. Devolve null se não sobrar fala.
 * `allowedMoves` em UCI; vazio/ausente = todos os legais.
 */
export function validateMessage(msg: CoachMessage, fen: string, allowedMoves?: string[]): CoachMessage | null {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  const legais = new Set(chess.moves({ verbose: true }).map((m) => m.from + m.to));
  const permitido = (u: string): boolean => legais.has(u) && (!allowedMoves?.length || allowedMoves.map(uci4).includes(u));

  const sanOk = (san: string): boolean => {
    try {
      const m = new Chess(fen).move(san);
      return permitido(m.from + m.to);
    } catch {
      return false;
    }
  };

  const frases = msg.fala.split(/(?<=[.!?])\s+/).filter((s) => {
    const toks = s.match(SAN_TOKEN) ?? [];
    return toks.every(sanOk);
  });
  if (!frases.length) return null;

  const out: CoachMessage = { fala: frases.join(' ') };
  if (msg.opcoes?.length) out.opcoes = msg.opcoes.filter((o) => o && typeof o.id === 'string' && typeof o.texto === 'string');
  const setas = (msg.setas ?? []).filter((s) => SQUARE.test(s.de) && SQUARE.test(s.para) && permitido(s.de + s.para));
  if (setas.length) out.setas = setas;
  const dest = (msg.destaque ?? []).filter((c): c is Square => SQUARE.test(c));
  if (dest.length) out.destaque = dest;
  return out;
}

export interface FallbackOptions {
  /** Tempo máximo esperando o provedor online (ms). Padrão 4000. */
  timeoutMs?: number;
}

/** Usa o provedor online; se falhar, demorar ou devolver lixo, cai para o offline. */
export function withFallback(online: CoachProvider | null, offline: CoachProvider, opts: FallbackOptions = {}): CoachProvider {
  const timeoutMs = opts.timeoutMs ?? 4000;
  return {
    async explain(ctx) {
      if (!online) return offline.explain(ctx);
      const fen = ctx.review?.fenBefore ?? ctx.fen;
      const allowed = ctx.allowedMoves ?? (ctx.review ? [ctx.review.uci, ctx.review.bestMoveUci].filter((u): u is string => !!u) : undefined);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<never>((_, rej) => {
          timer = setTimeout(() => rej(new Error('timeout')), timeoutMs);
        });
        const res = await Promise.race([online.explain(ctx), timeout]);
        const ok = (Array.isArray(res) ? res : []).map((m) => validateMessage(m, fen, allowed)).filter((m): m is CoachMessage => m !== null);
        return ok.length ? ok : offline.explain(ctx);
      } catch {
        return offline.explain(ctx);
      } finally {
        if (timer) clearTimeout(timer);
      }
    },
  };
}
