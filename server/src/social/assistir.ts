import { Chess } from 'chess.js';
import type { AtividadeAmigo } from './protocol';

/** Quem assiste vê a partida ao vivo, sem atraso (o fair play vale só para quem joga). */
export const ATRASO_PLIES = 0;
/** Atividade (Escola) vale 2 min no servidor; o app renova a cada ~60 s. */
export const ATIVIDADE_TTL_MS = 120_000;

export interface EspectadorEntrada {
  id: string;
  ritmo: string;
  brancas: string;
  pretas: string;
  lances: { uci: string; san: string }[];
  relogio: { b: number; p: number };
  fim?: { resultado: string; motivo: string; rating?: unknown } | null;
}
export interface EstadoAssistir {
  jogoId: string;
  ritmo: string;
  brancas: string;
  pretas: string;
  fen: string;
  pgn: string;
  /** Lances (meios-lances) mostrados. */
  ply: number;
  vez: 'b' | 'p';
  /** Último lance mostrado (origem/destino), para destacar. */
  ultimo?: string;
  relogio: { b: number; p: number };
  /** Sempre false: o espectador vê a partida ao vivo (campo mantido por compatibilidade). */
  atrasado: boolean;
  fim?: { resultado: string; motivo: string };
}

/** Monta o que o espectador pode ver: a partida ao vivo, lance a lance. */
export function estadoEspectador(e: EspectadorEntrada): EstadoAssistir {
  const terminou = !!e.fim;
  const n = terminou ? e.lances.length : Math.max(0, e.lances.length - ATRASO_PLIES);
  const chess = new Chess();
  for (const l of e.lances.slice(0, n)) chess.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] });
  const out: EstadoAssistir = {
    jogoId: e.id, ritmo: e.ritmo, brancas: e.brancas, pretas: e.pretas,
    fen: chess.fen(), pgn: chess.pgn(), ply: n, vez: chess.turn() === 'w' ? 'b' : 'p',
    relogio: { b: Math.max(0, Math.round(e.relogio.b)), p: Math.max(0, Math.round(e.relogio.p)) },
    atrasado: false,
  };
  if (n > 0) out.ultimo = e.lances[n - 1].uci;
  if (e.fim) out.fim = { resultado: e.fim.resultado, motivo: e.fim.motivo };
  return out;
}

export interface AtividadeRec { nivel: number; licao: string; ate: number }

/** Atividade da Escola vigente (TTL) e permitida pela opção do dono; senão undefined. */
export function escolaVigente(c: { atividade?: AtividadeRec; mostrarAtividade?: boolean }, now: number): AtividadeAmigo | undefined {
  if (c.mostrarAtividade === false || !c.atividade || c.atividade.ate <= now) return undefined;
  return { tipo: 'escola', nivel: c.atividade.nivel, licao: c.atividade.licao };
}

/** Valida o corpo do sinal da Escola. */
export function validarAtividade(b: Record<string, any>): { nivel: number; licao: string } | null {
  const nivel = Number(b.nivel);
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 99) return null;
  if (typeof b.licao !== 'string') return null;
  // só texto simples e curto (sem controle/HTML)
  const licao = b.licao.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
  if (!licao) return null;
  return { nivel, licao };
}
