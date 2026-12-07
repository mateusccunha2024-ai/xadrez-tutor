/**
 * Hábito de estudo. Dia = data local do aparelho (YYYY-MM-DD, não UTC).
 *
 * Sequência separada da meta (estratégia de engajamento, 2026-12):
 * - Dia ATIVO (conta na sequência) = qualquer atividade concluída: 1 puzzle, exercício, lição ou partida.
 * - Dia COMPLETO (meta) = minutos >= meta.minutos OU (meta.exercicios > 0 e exercícios >= meta.exercicios). Rende bônus, não quebra nada.
 *
 * Congelamento GANHO: +1 a cada 7 dias ativos seguidos, no máximo 2 guardados. Um dia sem atividade
 * gasta um congelamento (se houver e se a sequência estiver viva). O dia congelado não soma na contagem.
 *
 * Reparo: se a sequência quebrou ONTEM (sem congelamento), hoje dá para reparar revisando
 * `REVISOES_REPARO` erros antigos. O dia reparado vira ponte (não soma, não gasta congelamento).
 *
 * Tudo calculado na leitura; só `reparado` e `revisoes` são gravados no registro do dia.
 */
export interface DayRecord {
  minutes: number;
  exercises: number;
  /** Revisões de erros antigos feitas no dia (usadas no reparo). */
  revisoes?: number;
  /** Dia perdido que foi reparado no dia seguinte. */
  reparado?: boolean;
}
export type HabitDays = Record<string, DayRecord>;
export interface DailyGoal {
  minutes: number;
  exercises: number;
}
export const DEFAULT_GOAL: DailyGoal = { minutes: 10, exercises: 0 };
export const DIAS_POR_CONGELAMENTO = 7;
export const MAX_CONGELAMENTOS = 2;
export const REVISOES_REPARO = 6;

const pad = (n: number) => String(n).padStart(2, '0');
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function metGoal(rec: DayRecord | undefined, goal: DailyGoal): boolean {
  if (!rec) return false;
  if (rec.minutes >= goal.minutes && (goal.minutes > 0 || goal.exercises === 0)) return true;
  return goal.exercises > 0 && rec.exercises >= goal.exercises;
}

/** O dia tem alguma atividade concluída (mantém a sequência). */
export function diaAtivo(rec: DayRecord | undefined): boolean {
  return !!rec && (rec.minutes > 0 || rec.exercises > 0);
}

export function registerActivity(days: HabitDays, date: Date, minutes: number, exercises = 0, revisoes = 0): HabitDays {
  if (!(minutes >= 0) || !(exercises >= 0) || !(revisoes >= 0)) throw new Error('valores não podem ser negativos');
  const k = dayKey(date);
  const cur = days[k] ?? { minutes: 0, exercises: 0 };
  const rec: DayRecord = { ...cur, minutes: cur.minutes + minutes, exercises: cur.exercises + exercises };
  if (revisoes > 0 || cur.revisoes) rec.revisoes = (cur.revisoes ?? 0) + revisoes;
  return { ...days, [k]: rec };
}

export type StatusDia = 'ativo' | 'congelado' | 'reparado' | 'perdido' | 'hoje-pendente';

export interface EstadoSequencia {
  /** Dias ativos da sequência atual (hoje entra se já estiver ativo). */
  dias: number;
  /** Congelamentos guardados agora (0..MAX_CONGELAMENTOS). */
  congelamentos: number;
  /** Dias ativos que faltam para ganhar o próximo congelamento (0 se já está no máximo). */
  faltamParaCongelar: number;
  /** Hoje já tem atividade. */
  ativoHoje: boolean;
  /** Hoje cumpriu a meta (dia completo). */
  metaHoje: boolean;
  /** Dia (ontem) que ainda pode ser reparado hoje; null se não há reparo possível. */
  reparavel: string | null;
  /** Tamanho da sequência que volta se o reparo for feito. */
  sequenciaAntesDoReparo: number;
  /** Revisões de hoje que contam para o reparo. */
  revisoesHoje: number;
  /** Situação de cada dia desde o primeiro registro até ontem (para calendário e métricas). */
  historico: Record<string, StatusDia>;
}

/**
 * Estado completo da sequência. Percorre os dias do primeiro registro até hoje.
 * Hoje sem atividade não quebra nada (ainda dá tempo).
 */
export function estadoSequencia(days: HabitDays, today: Date, goal: DailyGoal = DEFAULT_GOAL): EstadoSequencia {
  const hojeK = dayKey(today);
  const chaves = Object.keys(days).filter((k) => k <= hojeK && (diaAtivo(days[k]) || days[k]?.reparado)).sort();
  const historico: Record<string, StatusDia> = {};
  let dias = 0;
  let seguidos = 0; // dias ativos seguidos desde o último ganho (só dias ativos contam)
  let congelamentos = 0;
  let reparavel: string | null = null;
  let sequenciaAntesDoReparo = 0;

  const ganhar = () => {
    seguidos++;
    if (seguidos >= DIAS_POR_CONGELAMENTO) {
      seguidos = 0;
      if (congelamentos < MAX_CONGELAMENTOS) congelamentos++;
    }
  };

  if (chaves.length > 0) {
    for (let cur = parseKey(chaves[0]); dayKey(cur) < hojeK; cur = addDays(cur, 1)) {
      const k = dayKey(cur);
      const rec = days[k];
      if (diaAtivo(rec)) {
        dias++;
        ganhar();
        historico[k] = 'ativo';
      } else if (rec?.reparado && dias > 0) {
        historico[k] = 'reparado';
      } else if (dias > 0 && congelamentos > 0) {
        congelamentos--;
        historico[k] = 'congelado';
      } else {
        if (dias > 0 && dayKey(addDays(cur, 1)) === hojeK) {
          reparavel = k;
          sequenciaAntesDoReparo = dias;
        }
        dias = 0;
        seguidos = 0;
        historico[k] = 'perdido';
      }
    }
  }
  const recHoje = days[hojeK];
  const ativoHoje = diaAtivo(recHoje);
  if (ativoHoje) {
    dias++;
    ganhar();
  }
  return {
    dias,
    congelamentos,
    faltamParaCongelar: congelamentos >= MAX_CONGELAMENTOS ? 0 : DIAS_POR_CONGELAMENTO - seguidos,
    ativoHoje,
    metaHoje: metGoal(recHoje, goal),
    reparavel,
    sequenciaAntesDoReparo,
    revisoesHoje: recHoje?.revisoes ?? 0,
    historico,
  };
}

/** Dias da sequência atual (atalho de `estadoSequencia`). `goal` fica por compatibilidade: a meta não decide a sequência. */
export function streak(days: HabitDays, today: Date, goal: DailyGoal = DEFAULT_GOAL): number {
  return estadoSequencia(days, today, goal).dias;
}

/** Marca o dia perdido como reparado, se o reparo vale hoje e as revisões bastam. Devolve os dias atualizados ou null. */
export function aplicarReparo(days: HabitDays, today: Date): HabitDays | null {
  const e = estadoSequencia(days, today);
  if (!e.reparavel || e.revisoesHoje < REVISOES_REPARO) return null;
  const cur = days[e.reparavel] ?? { minutes: 0, exercises: 0 };
  return { ...days, [e.reparavel]: { ...cur, reparado: true } };
}
