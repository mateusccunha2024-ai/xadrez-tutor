/**
 * Repetição espaçada. Acerto avança 1 → 3 → 7 → 21 dias (e fica em 21); erro volta ao início.
 * Todas as datas são ms epoch injetados (nada de Date.now aqui).
 */
export const INTERVALS_DAYS = [1, 3, 7, 21] as const;
const DAY_MS = 86_400_000;

export interface TrainingItem {
  id: string;
  fen: string;
  bestMove: string;
  theme: string;
  /** Índice em INTERVALS_DAYS do próximo intervalo a aplicar. */
  stage: number;
  /** Quando fica disponível (ms epoch). */
  due: number;
  criadoEm: number;
  lapses: number;
  lastReviewed?: number;
}

export function newItem(src: { fen: string; bestMove: string; theme: string; id?: string }, now: number): TrainingItem {
  const id = src.id ?? `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, fen: src.fen, bestMove: src.bestMove, theme: src.theme, stage: 0, due: now, criadoEm: now, lapses: 0 };
}

export function review(item: TrainingItem, correct: boolean, now: number): TrainingItem {
  if (correct) {
    const stage = Math.min(item.stage + 1, INTERVALS_DAYS.length);
    const days = INTERVALS_DAYS[Math.min(item.stage, INTERVALS_DAYS.length - 1)];
    return { ...item, stage, due: now + days * DAY_MS, lastReviewed: now };
  }
  return { ...item, stage: 0, due: now + INTERVALS_DAYS[0] * DAY_MS, lapses: item.lapses + 1, lastReviewed: now };
}

export function dueItems(items: TrainingItem[], now: number, limit = Infinity): TrainingItem[] {
  return items
    .filter((i) => i.due <= now)
    .sort((a, b) => a.due - b.due)
    .slice(0, limit);
}
