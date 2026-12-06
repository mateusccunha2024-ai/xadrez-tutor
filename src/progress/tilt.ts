// L14: detector de "tilt" (várias derrotas ou erros seguidos em pouco tempo). Lógica pura + gravação em KV simples.
export type TipoEvento = 'derrota' | 'vitoria' | 'empate' | 'erro' | 'acerto';
export interface EventoTilt { t: number; k: TipoEvento }

export const MIN = 60_000;
export const REGRAS = {
  /** 3 derrotas seguidas em até 90 min. */
  derrotas: { qtd: 3, janela: 90 * MIN },
  /** 5 puzzles errados seguidos em até 20 min. */
  erros: { qtd: 5, janela: 20 * MIN },
  /** Depois de "dispensar", não avisa de novo por 2 h. */
  silencio: 2 * 60 * MIN,
  /** Guarda só os últimos eventos. */
  maxEventos: 60,
} as const;

export type Sugestao = { tipo: 'pausa' | 'treino-leve'; titulo: string; texto: string };

/** Sequência atual (do fim para trás) de eventos do mesmo tipo dentro da janela; para no primeiro evento "bom". */
function sequencia(eventos: readonly EventoTilt[], ruim: TipoEvento, bons: readonly TipoEvento[], agora: number, janela: number): number {
  let n = 0;
  const ord = [...eventos].sort((a, b) => b.t - a.t);
  for (const e of ord) {
    if (e.t > agora) continue;
    if (agora - e.t > janela) break;
    if (e.k === ruim) n += 1;
    else if (bons.includes(e.k)) break;
  }
  return n;
}

export interface Contexto {
  agora: number;
  /** Partida online em andamento: nunca interrompe. */
  emPartidaOnline?: boolean;
  /** Avisos dispensados até este instante. */
  silenciadoAte?: number;
}

export function avaliarTilt(eventos: readonly EventoTilt[], ctx: Contexto): Sugestao | null {
  if (ctx.emPartidaOnline) return null;
  if (ctx.silenciadoAte !== undefined && ctx.agora < ctx.silenciadoAte) return null;
  const d = sequencia(eventos.filter((e) => e.k !== 'erro' && e.k !== 'acerto'), 'derrota', ['vitoria', 'empate'], ctx.agora, REGRAS.derrotas.janela);
  if (d >= REGRAS.derrotas.qtd) {
    return { tipo: 'pausa', titulo: 'Que tal uma pausa?', texto: `${d} derrotas seguidas. Respire, beba uma água e volte com a cabeça fresca. Ou faça um treino leve.` };
  }
  const e = sequencia(eventos.filter((x) => x.k === 'erro' || x.k === 'acerto'), 'erro', ['acerto'], ctx.agora, REGRAS.erros.janela);
  if (e >= REGRAS.erros.qtd) {
    return { tipo: 'treino-leve', titulo: 'Hora de algo mais leve', texto: `${e} erros seguidos. Experimente lições ou puzzles fáceis para recuperar a confiança.` };
  }
  return null;
}

export function registrar(eventos: readonly EventoTilt[], novo: EventoTilt): EventoTilt[] {
  return [...eventos, novo].sort((a, b) => a.t - b.t).slice(-REGRAS.maxEventos);
}

/** Resultado de partida (0 / 0.5 / 1, do ponto de vista do aluno) vira evento. */
export const eventoDePartida = (t: number, result: number): EventoTilt => ({ t, k: result >= 1 ? 'vitoria' : result > 0 ? 'empate' : 'derrota' });

// ---- armazenamento ----
interface Armazem { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const TILT_KEY = 'xt.tilt.eventos';
export const TILT_SILENCIO_KEY = 'xt.tilt.silencio';

export function lerEventos(s: Armazem): EventoTilt[] {
  try {
    const v = JSON.parse(s.getItem(TILT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((e): e is EventoTilt => !!e && typeof e.t === 'number' && ['derrota', 'vitoria', 'empate', 'erro', 'acerto'].includes(e.k)) : [];
  } catch { return []; }
}
export function gravarEvento(s: Armazem, novo: EventoTilt): void {
  try { s.setItem(TILT_KEY, JSON.stringify(registrar(lerEventos(s), novo))); } catch { /* sem armazenamento */ }
}
export function lerSilencio(s: Armazem): number | undefined {
  const n = Number(s.getItem(TILT_SILENCIO_KEY));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}
export function silenciar(s: Armazem, agora: number): void {
  try { s.setItem(TILT_SILENCIO_KEY, String(agora + REGRAS.silencio)); } catch { /* sem armazenamento */ }
}
