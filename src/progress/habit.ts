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

/** Percorre a corrente de trás para frente: quantos dias contam e quais dias o congelamento cobriu. */
function corrente(days: HabitDays, today: Date, goal: DailyGoal, freeze: boolean): { count: number; congelados: Set<string> } {
  const met = (d: Date) => metGoal(days[dayKey(d)], goal);
  let cursor = met(today) ? addDays(today, 0) : addDays(today, -1);
  const usedWeeks = new Set<string>();
  const congelados = new Set<string>();
  let count = 0;
  for (;;) {
    if (met(cursor)) {
      count++;
    } else {
      const wk = weekKey(cursor);
      if (freeze && !usedWeeks.has(wk) && met(addDays(cursor, -1))) {
        usedWeeks.add(wk);
        congelados.add(dayKey(cursor));
      } else break;
    }
    cursor = addDays(cursor, -1);
  }
  return { count, congelados };
}

export function streak(days: HabitDays, today: Date, goal: DailyGoal = DEFAULT_GOAL, freeze = true): number {
  return corrente(days, today, goal, freeze).count;
}

export type EstadoDia = 'feito' | 'congelado' | 'perdido' | 'hoje' | 'futuro';
export interface DiaSemana {
  dia: string;
  letra: string;
  estado: EstadoDia;
}
const LETRAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

/**
 * Os 7 dias da semana atual (segunda a domingo) para a "semana da sequência".
 * 'congelado' = dia não cumprido que o congelamento de `streak()` cobriu (mesma regra).
 * 'hoje' = hoje ainda sem meta; se cumpriu, vira 'feito'.
 */
export function semanaSequencia(days: HabitDays, today: Date, goal: DailyGoal = DEFAULT_GOAL, freeze = true): DiaSemana[] {
  const { congelados } = corrente(days, today, goal, freeze);
  const seg = addDays(today, -((today.getDay() + 6) % 7));
  const hoje = dayKey(today);
  return LETRAS.map((letra, i) => {
    const dia = dayKey(addDays(seg, i));
    let estado: EstadoDia;
    if (dia > hoje) estado = 'futuro';
    else if (metGoal(days[dia], goal)) estado = 'feito';
    else if (dia === hoje) estado = 'hoje';
    else if (congelados.has(dia)) estado = 'congelado';
    else estado = 'perdido';
    return { dia, letra, estado };
  });
}
