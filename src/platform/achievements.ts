// Conquistas (medalhas): lógica pura. Cada medalha é calculada a partir de um resumo de estatísticas.
import { LESSONS } from '../content/lessons';
import { loadLessonsDone, loadPuzzleState, type KV } from '../screens/train/logic';
import type { Snapshot } from './snapshot';

export interface Stats {
  /** Dias seguidos de estudo (maior entre a atual e a melhor já vista). */
  streak: number;
  puzzlesSolved: number;
  lessonsDone: number;
  lessonsTotal: number;
  games: number;
  /** Venceu ao menos uma partida contra o computador. */
  wonVsComputer: boolean;
  /** Maior precisão (0..100) entre as partidas com análise; 0 se nenhuma. */
  bestAccuracy: number;
}

export interface Medal {
  id: string;
  nome: string;
  descricao: string;
  icone: string;
  /** Valor atual e meta (para "7/10"). */
  progresso: (s: Stats) => { atual: number; meta: number };
}

const alvo = (icone: string, id: string, nome: string, descricao: string, pick: (s: Stats) => number, meta: number | ((s: Stats) => number)): Medal => ({
  id, nome, descricao, icone,
  progresso: (s) => ({ atual: pick(s), meta: typeof meta === 'function' ? meta(s) : meta }),
});

export const MEDALS: Medal[] = [
  alvo('🔥', 'seq-3', 'Pegando o ritmo', 'Estude 3 dias seguidos.', (s) => s.streak, 3),
  alvo('⚡', 'seq-7', 'Semana de ferro', 'Estude 7 dias seguidos.', (s) => s.streak, 7),
  alvo('🏔', 'seq-30', 'Mestre da rotina', 'Estude 30 dias seguidos.', (s) => s.streak, 30),
  alvo('🧩', 'puz-10', 'Caçador de táticas', 'Resolva 10 puzzles.', (s) => s.puzzlesSolved, 10),
  alvo('🎯', 'puz-100', 'Olho de águia', 'Resolva 100 puzzles.', (s) => s.puzzlesSolved, 100),
  alvo('👑', 'puz-500', 'Lenda dos puzzles', 'Resolva 500 puzzles.', (s) => s.puzzlesSolved, 500),
  alvo('📘', 'lic-5', 'Aluno aplicado', 'Conclua 5 lições.', (s) => s.lessonsDone, 5),
  alvo('🎓', 'lic-todas', 'Formatura', 'Conclua todas as lições.', (s) => s.lessonsDone, (s) => Math.max(1, s.lessonsTotal)),
  alvo('♟', 'jog-1', 'Primeira partida', 'Jogue uma partida.', (s) => s.games, 1),
  alvo('🤝', 'jog-10', 'Jogador de casa', 'Jogue 10 partidas.', (s) => s.games, 10),
  alvo('🏆', 'vit-1', 'Primeira vitória', 'Vença o computador pela primeira vez.', (s) => (s.wonVsComputer ? 1 : 0), 1),
  alvo('💎', 'prec-90', 'Precisão de mestre', 'Termine uma partida com 90% de precisão ou mais.', (s) => Math.round(s.bestAccuracy), 90),
];

export interface MedalStatus { medal: Medal; atual: number; meta: number; ganha: boolean }

export function evaluateMedals(s: Stats): MedalStatus[] {
  return MEDALS.map((medal) => {
    const { atual, meta } = medal.progresso(s);
    return { medal, atual: Math.min(atual, meta), meta, ganha: atual >= meta };
  });
}

/** IDs ganhos que ainda não foram vistos. */
export function newlyEarned(s: Stats, seen: string[]): MedalStatus[] {
  return evaluateMedals(s).filter((m) => m.ganha && !seen.includes(m.medal.id));
}

/** Monta o resumo a partir do snapshot do progresso e do localStorage (xt.puzzles, xt.lessons). */
export function statsFrom(snap: Snapshot, store: KV): Stats {
  const puz = loadPuzzleState(store, snap.profile.ratingEstimado);
  const lessons = new Set([...snap.licoesConcluidas, ...loadLessonsDone(store)]);
  const ids = new Set(LESSONS.map((l) => l.id));
  const done = [...lessons].filter((i) => ids.has(i)).length;
  return {
    streak: snap.streak,
    // 'done' guarda todos os puzzles feitos (certos ou não); 'day.solved' é só do dia. Contamos os feitos.
    puzzlesSolved: puz.done.length,
    lessonsDone: done,
    lessonsTotal: LESSONS.length,
    games: snap.games.length,
    wonVsComputer: snap.games.some((g) => g.result === 1),
    bestAccuracy: snap.games.reduce((m, g) => Math.max(m, typeof g.accuracy === 'number' ? g.accuracy : 0), 0),
  };
}

const SEEN_KEY = 'xt.medalhas';
export function loadSeen(store: KV): string[] {
  try {
    const v = JSON.parse(store.getItem(SEEN_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
export function saveSeen(store: KV, ids: string[]): void {
  store.setItem(SEEN_KEY, JSON.stringify([...new Set(ids)]));
}

/** Medalhas novas para avisar; marca como vistas. */
export function takeNewMedals(snap: Snapshot, store: KV): MedalStatus[] {
  const fresh = newlyEarned(statsFrom(snap, store), loadSeen(store));
  if (fresh.length) saveSeen(store, [...loadSeen(store), ...fresh.map((m) => m.medal.id)]);
  return fresh;
}
