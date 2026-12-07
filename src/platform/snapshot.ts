// Leitura agregada do progresso (usa só a API pública de Progress: exportJson).
import type { Progress, Profile, GameSummary, EstadoSequencia } from '../progress';
import { dayKey } from '../progress/habit';

export interface Snapshot {
  profile: Profile;
  games: GameSummary[];
  streak: number;
  /** Estado da sequência (congelamentos, reparo). Opcional para snapshots antigos/testes. */
  sequencia?: EstadoSequencia;
  /** Minutos estudados hoje. */
  hojeMin: number;
  /** IDs de lições concluídas (chaves da coleção 'lessons'). */
  licoesConcluidas: string[];
}

type Bag = Record<string, Record<string, unknown> | undefined>;

export function parseBackup(json: string): Bag {
  try {
    const j = JSON.parse(json) as { data?: Bag };
    return j.data ?? {};
  } catch {
    return {};
  }
}

export function minutesOn(daily: Record<string, unknown> | undefined, key: string): number {
  const r = daily?.[key] as { minutes?: number } | undefined;
  return typeof r?.minutes === 'number' ? r.minutes : 0;
}

export async function loadSnapshot(progress: Progress, now: Date = new Date()): Promise<Snapshot> {
  const [profile, games, sequencia, json] = await Promise.all([
    progress.getProfile(),
    progress.listGames(),
    progress.sequencia(now),
    progress.exportJson(),
  ]);
  const streak = sequencia.dias;
  const bag = parseBackup(json);
  return {
    profile,
    games,
    streak,
    sequencia,
    hojeMin: minutesOn(bag.daily, dayKey(now)),
    licoesConcluidas: [...new Set([...Object.keys(bag.lessons ?? {}), ...lessonsDoneLocal()])],
  };
}

/** Lições concluídas na aba Lições (guardadas em localStorage 'xt.lessons'). */
function lessonsDoneLocal(): string[] {
  try {
    const j = JSON.parse(globalThis.localStorage?.getItem('xt.lessons') ?? '[]') as unknown;
    return Array.isArray(j) ? j.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
