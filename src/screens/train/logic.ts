// Lógica pura da tela Treinar (sem DOM): lances, rating de puzzles (Glicko), armazenamento local.
import { Chess } from 'chess.js';
import { glicko1, rdComTempo } from '../../progress/glicko';
import { THEME_NAMES, type Puzzle } from '../../content/puzzles';

export const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/** Lances legais da posição: casa → destinos. */
export function legalDests(fen: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let game: Chess;
  try { game = new Chess(fen); } catch { return out; }
  for (const m of game.moves({ verbose: true })) {
    const list = out.get(m.from);
    if (list) list.push(m.to); else out.set(m.from, [m.to]);
  }
  return out;
}

export function toUci(from: string, to: string, promotion?: string): string {
  return `${from}${to}${promotion ?? ''}`;
}

/** Aplica um lance UCI e devolve a nova FEN (ou null se ilegal). */
export function applyUciFen(fen: string, uci: string): string | null {
  try {
    const g = new Chess(fen);
    g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
    return g.fen();
  } catch { return null; }
}

/** Converte "e2e4" ou SAN ("Nf3") em UCI na posição; null se não der. */
export function normalizeBestMove(fen: string, best: string): string | null {
  if (UCI_RE.test(best)) return best;
  try {
    const m = new Chess(fen).move(best);
    return `${m.from}${m.to}${m.promotion ?? ''}`;
  } catch { return null; }
}

/** Solução em SAN (português) a partir de uma lista UCI. */
export function sanLine(fen: string, ucis: string[], toPt: (s: string) => string = (s) => s): string[] {
  const g = new Chess(fen);
  const out: string[] = [];
  for (const u of ucis) {
    try {
      const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u.slice(4) || undefined });
      out.push(toPt(m.san));
    } catch { break; }
  }
  return out;
}

export function turnColor(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}

/** RD de puzzles para quem ainda não tinha (dados antigos): mantém o rating, e quem já resolveu muitos começa "estabelecido". */
export function rdInicialPuzzles(played: number): number {
  return played >= 30 ? 80 : played >= 10 ? 150 : 350;
}
/** Os puzzles do acervo não guardam RD: tratados como bem conhecidos. */
export const RD_PUZZLE = 75;

/** Elo antigo (não é mais usado no rating de puzzles, que agora é Glicko): nota nova do aluno contra o puzzle. score 1 acerto, 0.5 com dica, 0 erro. K=40 nos primeiros 30. */
export function eloAfter(rating: number, puzzleRating: number, score: number, played: number): number {
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  const k = played < 30 ? 40 : 20;
  return Math.max(100, Math.round(rating + k * (score - expected)));
}

/** Tema para estatística: o escolhido, senão o primeiro conhecido do puzzle. */
export function mainTheme(p: Puzzle, chosen?: string): string {
  if (chosen && p.themes.includes(chosen)) return chosen;
  return p.themes.find((t) => t in THEME_NAMES && !['opening', 'middlegame', 'endgame'].includes(t)) ?? p.themes[0] ?? 'geral';
}

/** Temas disponíveis no acervo (com nome PT-BR), mais fracos primeiro, depois por quantidade. */
export function themeChoices(pool: Puzzle[], weakest: string[]): { id: string; weak: boolean }[] {
  const count = new Map<string, number>();
  for (const p of pool) for (const t of p.themes) if (t in THEME_NAMES) count.set(t, (count.get(t) ?? 0) + 1);
  const weak = weakest.filter((t) => count.has(t));
  const rest = [...count.keys()].filter((t) => !weak.includes(t)).sort((a, b) => count.get(b)! - count.get(a)!);
  return [...weak.map((id) => ({ id, weak: true })), ...rest.map((id) => ({ id, weak: false }))];
}

/* ---------- armazenamento local ---------- */

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
const mem = new Map<string, string>();
const memKV: KV = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
export function kv(): KV {
  try { if (typeof localStorage !== 'undefined') return localStorage; } catch { /* modo privado */ }
  return memKV;
}

export const todayKey = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Estado dos puzzles do aluno (chave xt.puzzles). */
export interface PuzzleState {
  rating: number;
  /** Glicko: desvio do rating de puzzles e quando foi o último (o RD sobe com o tempo parado). Ausentes em dados antigos. */
  rd?: number;
  em?: number;
  played: number;
  done: string[];
  day: { date: string; count: number; solved: number };
}
const PUZZLE_KEY = 'xt.puzzles';

export function loadPuzzleState(store: KV, startRating: number, now: Date = new Date()): PuzzleState {
  let raw: Partial<PuzzleState> = {};
  try { raw = JSON.parse(store.getItem(PUZZLE_KEY) ?? '{}') as Partial<PuzzleState>; } catch { /* corrompido */ }
  const today = todayKey(now);
  const day = raw.day && raw.day.date === today ? raw.day : { date: today, count: 0, solved: 0 };
  return {
    rating: typeof raw.rating === 'number' ? raw.rating : startRating,
    rd: typeof raw.rd === 'number' ? raw.rd : rdInicialPuzzles(typeof raw.played === 'number' ? raw.played : 0),
    em: typeof raw.em === 'number' ? raw.em : undefined,
    played: typeof raw.played === 'number' ? raw.played : 0,
    done: Array.isArray(raw.done) ? raw.done.filter((x) => typeof x === 'string') : [],
    day,
  };
}
export function savePuzzleState(store: KV, s: PuzzleState): void {
  store.setItem(PUZZLE_KEY, JSON.stringify(s));
}

/** Registra o resultado de um puzzle (uma vez por puzzle). */
export function applyPuzzleResult(s: PuzzleState, puzzle: Puzzle, score: number, now: Date = new Date()): PuzzleState {
  const today = todayKey(now);
  const day = s.day.date === today ? s.day : { date: today, count: 0, solved: 0 };
  const rd = rdComTempo(s.rd ?? rdInicialPuzzles(s.played), s.em ? now.getTime() - s.em : 0);
  const n = glicko1({ rating: s.rating, rd }, { rating: puzzle.rating, rd: RD_PUZZLE }, score);
  return {
    rating: Math.round(n.rating),
    rd: Math.round(n.rd * 10) / 10,
    em: now.getTime(),
    played: s.played + 1,
    done: s.done.includes(puzzle.id) ? s.done : [...s.done, puzzle.id],
    day: { date: today, count: day.count + 1, solved: day.solved + (score > 0 ? 1 : 0) },
  };
}

/** Lições concluídas (chave xt.lessons; a fachada Progress ainda não tem método para a coleção `lessons`). */
const LESSON_KEY = 'xt.lessons';
export function loadLessonsDone(store: KV): string[] {
  try {
    const v = JSON.parse(store.getItem(LESSON_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
export function markLessonDone(store: KV, id: string): string[] {
  const cur = loadLessonsDone(store);
  if (cur.includes(id)) return cur;
  const next = [...cur, id];
  store.setItem(LESSON_KEY, JSON.stringify(next));
  return next;
}
export function moduleProgress(lessonIds: string[], done: string[]): number {
  if (!lessonIds.length) return 0;
  return Math.round((lessonIds.filter((i) => done.includes(i)).length / lessonIds.length) * 100);
}

/** Minutos gastos (limitados a 5 por atividade para não inflar a meta se a aba ficar aberta). */
export function minutesSince(startMs: number, nowMs: number = Date.now()): number {
  return Math.min(5, Math.max(0, (nowMs - startMs) / 60000));
}
