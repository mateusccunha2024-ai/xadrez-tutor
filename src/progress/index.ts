/** Contrato público do progresso do aluno. Tudo local; a UI só usa a fachada `Progress`. */
import { MemoryStore, IndexedDbStore, COLLECTIONS, type KeyValueStore, type Collection } from './storage';
import { newProfile, updateRating, type Profile, type GameResult } from './profile';
import { newItem, review, dueItems, type TrainingItem } from './srs';
import { record, weakestThemes, type ThemeStats } from './weakness';
import { registerActivity, streak, dayKey as dayKeyOf, DEFAULT_GOAL, type DailyGoal, type DayRecord } from './habit';

export { MemoryStore, IndexedDbStore, COLLECTIONS };
export type { KeyValueStore, Collection, Profile, GameResult, TrainingItem, ThemeStats, DailyGoal, DayRecord };

export interface GameSummary {
  id: string;
  playedAt: number;
  result: GameResult;
  opponentRating: number;
  color: 'w' | 'b';
  moves?: number;
  accuracy?: number;
  /** Se false, não altera o rating (ex.: partida com dica ilimitada). Padrão true. */
  rated?: boolean;
}

export interface ProgressOptions {
  now?: () => Date;
  newId?: () => string;
}

export const BACKUP_VERSION = 1;
const PROFILE_KEY = 'me';
const GOAL_KEY = 'goal';
const DEFAULT_RATING = 800;

export class Progress {
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(private readonly store: KeyValueStore, opts: ProgressOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.newId = opts.newId ?? (() => `${this.now().getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  }

  async getProfile(): Promise<Profile> {
    const p = await this.store.get<Profile>('profile', PROFILE_KEY);
    if (p) return p;
    const created = newProfile('Aluno', DEFAULT_RATING, DEFAULT_RATING, this.now().getTime(), this.newId());
    await this.store.put('profile', PROFILE_KEY, created);
    return created;
  }

  /** Grava o resultado do teste de nível (também define o rating inicial). */
  async setNivelInicial(nivel: number, nome?: string): Promise<Profile> {
    const p = await this.getProfile();
    const next: Profile = { ...p, nivelInicial: nivel, ratingEstimado: nivel, partidas: 0, nome: nome ?? p.nome };
    await this.store.put('profile', PROFILE_KEY, next);
    return next;
  }

  async saveGameSummary(g: Omit<GameSummary, 'id' | 'playedAt'> & { id?: string; playedAt?: number }): Promise<GameSummary> {
    const full: GameSummary = { ...g, id: g.id ?? this.newId(), playedAt: g.playedAt ?? this.now().getTime() };
    await this.store.put('games', full.id, full);
    if (full.rated !== false) {
      const p = await this.getProfile();
      await this.store.put('profile', PROFILE_KEY, updateRating(p, full.result, full.opponentRating));
    }
    return full;
  }

  async listGames(): Promise<GameSummary[]> {
    const all = (await this.store.entries<GameSummary>('games')).map(([, v]) => v);
    return all.sort((a, b) => b.playedAt - a.playedAt);
  }

  /** Um erro do aluno vira item de treino e conta como erro no tema. */
  async addMistake(m: { fen: string; bestMove: string; theme: string }): Promise<TrainingItem> {
    const now = this.now().getTime();
    const item = newItem({ ...m, id: this.newId() }, now);
    await this.store.put('mistakes', item.id, item);
    await this.bump(m.theme, false, now);
    return item;
  }

  async dueTraining(limit?: number): Promise<TrainingItem[]> {
    const items = (await this.store.entries<TrainingItem>('mistakes')).map(([, v]) => v);
    return dueItems(items, this.now().getTime(), limit);
  }

  async recordTrainingResult(id: string, correct: boolean): Promise<TrainingItem> {
    const item = await this.store.get<TrainingItem>('mistakes', id);
    if (!item) throw new Error(`item de treino não encontrado: ${id}`);
    const now = this.now().getTime();
    const next = review(item, correct, now);
    await this.store.put('mistakes', id, next);
    await this.bump(item.theme, correct, now);
    return next;
  }

  async weakestThemes(n: number): Promise<string[]> {
    const entries = await this.store.entries<ThemeStats>('puzzleStats');
    return weakestThemes(Object.fromEntries(entries), n, this.now().getTime());
  }

  async setDailyGoal(goal: DailyGoal): Promise<void> {
    await this.store.put('profile', GOAL_KEY, goal);
  }

  async registerActivity(date: Date, minutes: number, exercises = 0): Promise<void> {
    const key = dayKeyOf(date);
    const cur = await this.store.get<DayRecord>('daily', key);
    const days = registerActivity(cur ? { [key]: cur } : {}, date, minutes, exercises);
    await this.store.put('daily', key, days[key]);
  }

  async streak(today: Date = this.now()): Promise<number> {
    const goal = (await this.store.get<DailyGoal>('profile', GOAL_KEY)) ?? DEFAULT_GOAL;
    const days = Object.fromEntries(await this.store.entries<DayRecord>('daily'));
    return streak(days, today, goal);
  }

  async exportJson(): Promise<string> {
    const data: Record<string, Record<string, unknown>> = {};
    for (const c of COLLECTIONS) data[c] = Object.fromEntries(await this.store.entries(c));
    return JSON.stringify({ version: BACKUP_VERSION, exportedAt: this.now().getTime(), data });
  }

  /** Substitui todos os dados pelo backup. Valida antes de apagar qualquer coisa. */
  async importJson(json: string): Promise<void> {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') throw new Error('backup inválido');
    const b = parsed as { version?: unknown; data?: unknown };
    if (b.version !== BACKUP_VERSION) throw new Error('versão de backup não suportada');
    if (!b.data || typeof b.data !== 'object') throw new Error('backup sem dados');
    const data = b.data as Record<string, unknown>;
    for (const c of COLLECTIONS) {
      const col = data[c];
      if (col !== undefined && (typeof col !== 'object' || col === null || Array.isArray(col))) {
        throw new Error(`coleção inválida: ${c}`);
      }
    }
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

