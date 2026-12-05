/**
 * Hábito de estudo. Dia = data local do aparelho (YYYY-MM-DD, não UTC).
 * Um dia "cumpre a meta" se minutos >= meta.minutos OU (meta.exercicios > 0 e exercícios >= meta.exercicios).
 * Sequência (streak) = dias consecutivos cumprindo a meta, terminando hoje (ou ontem, se hoje ainda não cumpriu).
 *
 * Congelamento (opcional, ligado por padrão): 1 dia perdido por semana (segunda a domingo)
 * não quebra a sequência, desde que o dia anterior ao buraco tenha cumprido a meta.
 * O dia congelado não soma na contagem. Calculado na leitura; nada extra é gravado.
 */
export interface DayRecord {
  minutes: number;
  exercises: number;
}
export type HabitDays = Record<string, DayRecord>;
export interface DailyGoal {
  minutes: number;
  exercises: number;
}
export const DEFAULT_GOAL: DailyGoal = { minutes: 10, exercises: 0 };

const pad = (n: number) => String(n).padStart(2, '0');
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
/** Chave da semana (segunda-feira da semana, local). */
function weekKey(d: Date): string {
  const dow = (d.getDay() + 6) % 7; // segunda = 0
  return dayKey(addDays(d, -dow));
}

export function metGoal(rec: DayRecord | undefined, goal: DailyGoal): boolean {
  if (!rec) return false;
  if (rec.minutes >= goal.minutes && (goal.minutes > 0 || goal.exercises === 0)) return true;
  return goal.exercises > 0 && rec.exercises >= goal.exercises;
}

export function registerActivity(days: HabitDays, date: Date, minutes: number, exercises = 0): HabitDays {
  if (!(minutes >= 0) || !(exercises >= 0)) throw new Error('valores não podem ser negativos');
  const k = dayKey(date);
  const cur = days[k] ?? { minutes: 0, exercises: 0 };
  return { ...days, [k]: { minutes: cur.minutes + minutes, exercises: cur.exercises + exercises } };
}

export function streak(days: HabitDays, today: Date, goal: DailyGoal = DEFAULT_GOAL, freeze = true): number {
  const met = (d: Date) => metGoal(days[dayKey(d)], goal);
  let cursor = met(today) ? addDays(today, 0) : addDays(today, -1);
  const usedWeeks = new Set<string>();
  let count = 0;
  for (;;) {
    if (met(cursor)) {
      count++;
    } else {
      const wk = weekKey(cursor);
      if (freeze && !usedWeeks.has(wk) && met(addDays(cursor, -1))) usedWeeks.add(wk);
      else break;
    }
    cursor = addDays(cursor, -1);
  }
  return count;
}
