// Lógica pura da Corrida de puzzles (sem DOM): modos, dificuldade crescente, bot simulado e recordes.
import type { KV } from './logic';

export type RushMode = 'r3' | 'r5' | 'surv' | 'duelo';

export interface ModeInfo { id: RushMode; label: string; desc: string; seconds: number | null; lives: number | null }

export const MODES: ModeInfo[] = [
  { id: 'r3', label: 'Corrida 3 min', desc: 'Resolva o máximo de puzzles em 3 minutos.', seconds: 180, lives: null },
  { id: 'r5', label: 'Corrida 5 min', desc: 'Resolva o máximo de puzzles em 5 minutos.', seconds: 300, lives: null },
  { id: 'surv', label: 'Sobrevivência', desc: '3 vidas, sem tempo. Errou, perdeu uma vida.', seconds: null, lives: 3 },
  { id: 'duelo', label: 'Duelo contra o bot', desc: '3 minutos, mesmos puzzles. Quem resolver mais, vence.', seconds: 180, lives: null },
];

export const RUSH_KEY = 'xt.corrida';
export const RATING_STEP = 40;
export const BOT_RATING = 1400;

export function modeInfo(m: RushMode): ModeInfo {
  return MODES.find((x) => x.id === m) ?? MODES[0];
}

/** Rating-alvo do próximo puzzle: sobe a cada acerto. */
export function targetRating(start: number, solved: number): number {
  return Math.min(2800, Math.max(400, start) + solved * RATING_STEP);
}

/** Segundos que o bot leva para "resolver" um puzzle (mais difícil = mais lento). */
export function botSolveSeconds(puzzleRating: number, rng: () => number = Math.random): number {
  const base = 6 + Math.max(0, puzzleRating - 600) / 45;
  return Math.max(3, base * (0.7 + rng() * 0.6));
}

/** Chance de o bot acertar o puzzle (Elo esperado). */
export function botSuccessChance(puzzleRating: number, botRating = BOT_RATING): number {
  return 1 / (1 + Math.pow(10, (puzzleRating - botRating) / 400));
}

/** Instantes (s) em que o bot conclui cada acerto, até `duration`. Mesma curva de dificuldade do jogador. */
export function simulateBot(start: number, duration: number, rng: () => number = Math.random, botRating = BOT_RATING): number[] {
  const times: number[] = [];
  let t = 0;
  let solved = 0;
  for (let guard = 0; guard < 500; guard++) {
    const r = targetRating(start, solved);
    t += botSolveSeconds(r, rng);
    if (t > duration) break;
    if (rng() < botSuccessChance(r, botRating)) { times.push(t); solved++; }
  }
  return times;
}

/** Quantos acertos o bot tem no instante `elapsed`. */
export function botScoreAt(times: number[], elapsed: number): number {
  return times.filter((t) => t <= elapsed).length;
}

export type DuelResult = 'win' | 'lose' | 'draw';
export function duelResult(player: number, bot: number): DuelResult {
  return player > bot ? 'win' : player < bot ? 'lose' : 'draw';
}

export type Records = Partial<Record<RushMode, number>>;

export function loadRecords(kv: KV): Records {
  try {
    const raw = JSON.parse(kv.getItem(RUSH_KEY) ?? '{}') as unknown;
    const out: Records = {};
    if (raw && typeof raw === 'object') {
      for (const m of MODES) {
        const v = (raw as Record<string, unknown>)[m.id];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[m.id] = Math.floor(v);
      }
    }
    return out;
  } catch { return {}; }
}

/** Salva o recorde se for maior; devolve os recordes e se este é novo. */
export function saveRecord(kv: KV, mode: RushMode, score: number): { records: Records; isNew: boolean } {
  const records = loadRecords(kv);
  const isNew = score > 0 && score > (records[mode] ?? 0);
  if (isNew) {
    records[mode] = score;
    try { kv.setItem(RUSH_KEY, JSON.stringify(records)); } catch { /* sem armazenamento */ }
  }
  return { records, isNew };
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
