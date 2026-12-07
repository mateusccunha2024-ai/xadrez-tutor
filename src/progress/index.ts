/** Contrato público do progresso do aluno. Tudo local; a UI só usa a fachada `Progress`. */
import { MemoryStore, IndexedDbStore, COLLECTIONS, type KeyValueStore, type Collection } from './storage';
import { newProfile, updateRating, type Profile, type GameResult } from './profile';
import { newItem, review, dueItems, type TrainingItem } from './srs';
import { record, weakestThemes, type ThemeStats } from './weakness';
import { registerActivity, streak, estadoSequencia, aplicarReparo, dayKey as dayKeyOf, DEFAULT_GOAL, type DailyGoal, type DayRecord, type EstadoSequencia } from './habit';

export { MemoryStore, IndexedDbStore, COLLECTIONS };
export type { KeyValueStore, Collection, Profile, GameResult, TrainingItem, ThemeStats, DailyGoal, DayRecord, EstadoSequencia };

export interface GameSummary {
  id: string;
  playedAt: number;
  result: GameResult;
  opponentRating: number;
  color: 'w' | 'b';
  moves?: number;
  accuracy?: number;
  /** Quem foi o adversário: `sf1`..`sf5` ou `maia1100`/`maia1500`/`maia1900` (usado nos desbloqueios). */
  opponentKey?: string;
  /** Se false, não altera o rating (ex.: partida com dica ilimitada). Padrão true. */
  rated?: boolean;
  /** Lances em UCI e duração em minutos (usados pelo bot Espelho). */
  uci?: string[];
  minutes?: number;
}

export interface ProgressOptions {
  now?: () => Date;
  newId?: () => string;
}

export const BACKUP_VERSION = 1;
const PROFILE_KEY = 'me';
const GOAL_KEY = 'goal';
const DEFAULT_RATING = 800;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): boolean => typeof v === 'string';

/** Valida o formato de cada registro do backup, por coleção. */
const VALIDATORS: Record<Collection, (v: Record<string, unknown>) => boolean> = {
  profile: () => true,
  games: (v) => str(v.id) && num(v.playedAt) && num(v.result) && num(v.opponentRating),
  mistakes: (v) => str(v.id) && str(v.fen) && str(v.bestMove) && str(v.theme) && num(v.stage) && num(v.due),
  puzzleStats: (v) => num(v.acertos) && num(v.erros) && num(v.atualizadoEm),
  lessons: () => true,
  daily: (v) => num(v.minutes) && num(v.exercises) && (v.revisoes === undefined || num(v.revisoes)) && (v.reparado === undefined || typeof v.reparado === 'boolean'),
};

export class Progress {
  private readonly now: () => Date;
  private readonly newId: () => string;
  /** Fila de operações: cada leitura-e-gravação roda inteira antes da próxima (sem perda de atualização). */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: KeyValueStore, opts: ProgressOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.newId = opts.newId ?? (() => `${this.now().getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  }

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  getProfile(): Promise<Profile> {
    return this.serial(() => this.profile());
  }

  private async profile(): Promise<Profile> {
    const p = await this.store.get<Profile>('profile', PROFILE_KEY);
    if (p) return p;
    const created = newProfile('Aluno', DEFAULT_RATING, DEFAULT_RATING, this.now().getTime(), this.newId());
    await this.store.put('profile', PROFILE_KEY, created);
    return created;
  }

  /** Grava o resultado do teste de nível (também define o rating inicial). */
  setNivelInicial(nivel: number, nome?: string): Promise<Profile> {
    return this.serial(async () => {
      const p = await this.profile();
      const next: Profile = { ...p, nivelInicial: nivel, ratingEstimado: nivel, partidas: 0, nome: nome ?? p.nome };
      await this.store.put('profile', PROFILE_KEY, next);
      return next;
    });
  }

  /** Troca o nome mostrado no Perfil (1–24 caracteres; vazio = "Aluno"). */
  setNome(nome: string): Promise<Profile> {
    return this.serial(async () => {
      const p = await this.profile();
      const n = nome.replace(/\s+/g, ' ').trim().slice(0, 24) || 'Aluno';
      const next: Profile = { ...p, nome: n };
      await this.store.put('profile', PROFILE_KEY, next);
      return next;
    });
  }

  /** Idempotente por id: salvar a mesma partida de novo atualiza o registro mas não soma rating outra vez. */
  saveGameSummary(g: Omit<GameSummary, 'id' | 'playedAt'> & { id?: string; playedAt?: number }): Promise<GameSummary> {
    return this.serial(async () => {
      const full: GameSummary = { ...g, id: g.id ?? this.newId(), playedAt: g.playedAt ?? this.now().getTime() };
      const jaExistia = (await this.store.get<GameSummary>('games', full.id)) !== undefined;
      await this.store.put('games', full.id, full);
      if (!jaExistia && full.rated !== false) {
        const p = await this.profile();
        await this.store.put('profile', PROFILE_KEY, updateRating(p, full.result, full.opponentRating));
      }
      return full;
    });
  }

  listGames(): Promise<GameSummary[]> {
    return this.serial(async () => {
      const all = (await this.store.entries<GameSummary>('games')).map(([, v]) => v);
      return all.sort((a, b) => b.playedAt - a.playedAt);
    });
  }

  /** Um erro do aluno vira item de treino e conta como erro no tema. */
  addMistake(m: { fen: string; bestMove: string; theme: string }): Promise<TrainingItem> {
    return this.serial(async () => {
      const now = this.now().getTime();
      const item = newItem({ ...m, id: this.newId() }, now);
      await this.store.put('mistakes', item.id, item);
      await this.bump(m.theme, false, now);
      return item;
    });
  }

  dueTraining(limit?: number): Promise<TrainingItem[]> {
    return this.serial(async () => {
      const items = (await this.store.entries<TrainingItem>('mistakes')).map(([, v]) => v);
      return dueItems(items, this.now().getTime(), limit);
    });
  }

  /** Todos os erros salvos (vencidos ou não), para virar puzzles. */
  allTraining(): Promise<TrainingItem[]> {
    return this.serial(async () => (await this.store.entries<TrainingItem>('mistakes')).map(([, v]) => v));
  }

  recordTrainingResult(id: string, correct: boolean): Promise<TrainingItem> {
    return this.serial(async () => {
      const item = await this.store.get<TrainingItem>('mistakes', id);
      if (!item) throw new Error(`item de treino não encontrado: ${id}`);
      const now = this.now().getTime();
      const next = review(item, correct, now);
      await this.store.put('mistakes', id, next);
      await this.bump(item.theme, correct, now);
      return next;
    });
  }

  weakestThemes(n: number): Promise<string[]> {
    return this.serial(async () => {
      const entries = await this.store.entries<ThemeStats>('puzzleStats');
      return weakestThemes(Object.fromEntries(entries), n, this.now().getTime());
    });
  }

  setDailyGoal(goal: DailyGoal): Promise<void> {
    return this.serial(() => this.store.put('profile', GOAL_KEY, goal));
  }

  /** `revisoes`: revisões de erros antigos (contam para o reparo da sequência). */
  registerActivity(date: Date, minutes: number, exercises = 0, revisoes = 0): Promise<void> {
    return this.serial(async () => {
      const key = dayKeyOf(date);
      const cur = await this.store.get<DayRecord>('daily', key);
      const days = registerActivity(cur ? { [key]: cur } : {}, date, minutes, exercises, revisoes);
      await this.store.put('daily', key, days[key]);
    });
  }

  /** Dias de estudo brutos e a meta (para métricas). */
  habito(): Promise<{ days: Record<string, DayRecord>; goal: DailyGoal }> {
    return this.serial(async () => ({
      days: Object.fromEntries(await this.store.entries<DayRecord>('daily')),
      goal: (await this.store.get<DailyGoal>('profile', GOAL_KEY)) ?? DEFAULT_GOAL,
    }));
  }

  /** Estado completo da sequência (congelamentos, reparo, meta de hoje, histórico). */
  sequencia(today: Date = this.now()): Promise<EstadoSequencia> {
    return this.serial(async () => {
      const goal = (await this.store.get<DailyGoal>('profile', GOAL_KEY)) ?? DEFAULT_GOAL;
      const days = Object.fromEntries(await this.store.entries<DayRecord>('daily'));
      return estadoSequencia(days, today, goal);
    });
  }

  /** Repara a quebra de ontem se as revisões de hoje bastam. Devolve true se reparou. */
  repararSequencia(today: Date = this.now()): Promise<boolean> {
    return this.serial(async () => {
      const days = Object.fromEntries(await this.store.entries<DayRecord>('daily'));
      const novo = aplicarReparo(days, today);
      if (!novo) return false;
      const k = Object.keys(novo).find((key) => novo[key].reparado && !days[key]?.reparado);
      if (!k) return false;
      await this.store.put('daily', k, novo[k]);
      return true;
    });
  }

  streak(today: Date = this.now()): Promise<number> {
    return this.serial(async () => {
      const goal = (await this.store.get<DailyGoal>('profile', GOAL_KEY)) ?? DEFAULT_GOAL;
      const days = Object.fromEntries(await this.store.entries<DayRecord>('daily'));
      return streak(days, today, goal);
    });
  }

  exportJson(): Promise<string> {
    return this.serial(() => this.exportNow());
  }

  private async exportNow(): Promise<string> {
    const data: Record<string, Record<string, unknown>> = {};
    for (const c of COLLECTIONS) data[c] = Object.fromEntries(await this.store.entries(c));
    return JSON.stringify({ version: BACKUP_VERSION, exportedAt: this.now().getTime(), data });
  }

  /**
   * Substitui todos os dados pelo backup. Valida TUDO antes de apagar qualquer coisa e, se a
   * gravação falhar no meio, restaura o estado anterior (snapshot feito com exportJson).
   */
  importJson(json: string): Promise<void> {
    return this.serial(async () => {
      const parsed: unknown = JSON.parse(json);
      if (!isObj(parsed)) throw new Error('backup inválido');
      if (parsed.version !== BACKUP_VERSION) throw new Error('versão de backup não suportada');
      if (!isObj(parsed.data)) throw new Error('backup sem dados');
      const data = parsed.data;
      for (const c of COLLECTIONS) {
        const col = data[c];
        if (col === undefined) continue;
        if (!isObj(col)) throw new Error(`coleção inválida: ${c}`);
        for (const [k, v] of Object.entries(col)) {
          if (!isObj(v) || !VALIDATORS[c](v)) throw new Error(`registro inválido em ${c}: ${k}`);
        }
      }
      const snapshot = await this.exportNow();
      try {
        await this.replaceAll(data);
      } catch (err) {
        try {
          await this.replaceAll((JSON.parse(snapshot) as { data: Record<string, unknown> }).data);
        } catch {
          /* restauração falhou também: devolve o erro original */
        }
        throw err;
      }
    });
  }

  private async replaceAll(data: Record<string, unknown>): Promise<void> {
    for (const c of COLLECTIONS) {
      await this.store.clear(c);
      for (const [k, v] of Object.entries((data[c] as Record<string, unknown>) ?? {})) await this.store.put(c, k, v);
    }
  }

  private async bump(theme: string, correct: boolean, now: number): Promise<void> {
    const cur = await this.store.get<ThemeStats>('puzzleStats', theme);
    const next = record(cur ? { [theme]: cur } : {}, theme, correct, now);
    await this.store.put('puzzleStats', theme, next[theme]);
  }
}
