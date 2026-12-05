// Lógica pura das telas Início/Perfil/Onboarding (testável sem DOM).
import { Chess } from 'chess.js';
import { checkMove, type Puzzle } from '../content/puzzles';
import type { PlanItem } from '../coach';
import { updateRating, type GameResult } from '../progress/profile';

/* ---------- saudação ---------- */

export function periodo(hour: number): 'madrugada' | 'manha' | 'tarde' | 'noite' {
  if (hour < 5) return 'madrugada';
  if (hour < 12) return 'manha';
  if (hour < 18) return 'tarde';
  return 'noite';
}

export function greeting(hour: number, streak: number, nome?: string): { text: string; mood: 'feliz' | 'neutro' } {
  const p = periodo(hour);
  const oi = p === 'manha' ? 'Bom dia' : p === 'tarde' ? 'Boa tarde' : 'Boa noite';
  const n = nome && nome !== 'Aluno' ? `, ${nome}` : '';
  let extra: string;
  if (streak >= 7) extra = `${streak} dias seguidos! Que constância.`;
  else if (streak >= 2) extra = `${streak} dias seguidos. Vamos manter a sequência?`;
  else if (streak === 1) extra = 'Você treinou ontem. Bora de novo hoje?';
  else extra = p === 'madrugada' ? 'Treino rápido antes de dormir?' : 'Vamos treinar um pouquinho hoje?';
  return { text: `${oi}${n}! ${extra}`, mood: streak >= 2 ? 'feliz' : 'neutro' };
}

/* ---------- plano -> link ---------- */

export function planHref(item: PlanItem): string {
  switch (item.tipo) {
    case 'revisao': return '#/train?aba=erros';
    case 'puzzles': return `#/train?aba=puzzles&tema=${encodeURIComponent(item.tema)}`;
    case 'licao': return `#/train?aba=licoes&id=${encodeURIComponent(item.lessonId)}`;
    case 'partida': return `#/play?nivel=${item.botNivel}`;
  }
}

/* ---------- desafio do dia ---------- */

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Um puzzle fixo por data (mesmo dia = mesmo puzzle), em faixa acessível (700..1500). */
export function dailyPuzzle<T extends { id: string; rating: number }>(puzzles: T[], dateKey: string): T | null {
  let pool = puzzles.filter((p) => p.rating >= 700 && p.rating <= 1500);
  if (!pool.length) pool = puzzles;
  if (!pool.length) return null;
  const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[hashStr(dateKey) % sorted.length];
}

/* ---------- histórico de rating ---------- */

export interface RatingPoint { t: number; rating: number }
export interface GameLite { playedAt: number; result: GameResult; opponentRating: number; rated?: boolean }

/** Refaz a curva do rating repetindo o Elo sobre as partidas (cronológico). Primeiro ponto = nível inicial. */
export function ratingSeries(nivelInicial: number, games: GameLite[], t0 = 0): RatingPoint[] {
  const sorted = [...games].filter((g) => g.rated !== false).sort((a, b) => a.playedAt - b.playedAt);
  let p = { id: 'x', nome: '', criadoEm: 0, ratingEstimado: nivelInicial, nivelInicial, partidas: 0 };
  const out: RatingPoint[] = [{ t: sorted[0] ? Math.min(t0 || sorted[0].playedAt, sorted[0].playedAt) : t0, rating: nivelInicial }];
  for (const g of sorted) {
    p = updateRating(p, g.result, g.opponentRating);
    out.push({ t: g.playedAt, rating: p.ratingEstimado });
  }
  return out;
}

/** Pontos do gráfico (SVG) em coordenadas 0..w / 0..h. */
export function chartPoints(series: RatingPoint[], w: number, h: number, pad = 6): { x: number; y: number }[] {
  if (!series.length) return [];
  const rs = series.map((s) => s.rating);
  const lo = Math.min(...rs) - 25;
  const hi = Math.max(...rs) + 25;
  const span = hi - lo || 1;
  return series.map((s, i) => ({
    x: series.length === 1 ? w / 2 : pad + (i / (series.length - 1)) * (w - 2 * pad),
    y: pad + (1 - (s.rating - lo) / span) * (h - 2 * pad),
  }));
}

/* ---------- teste de nível ---------- */

/** Centros das 6 faixas de dificuldade (fácil -> difícil), cobrindo 600..1800. */
export const BANDAS = [700, 900, 1100, 1300, 1500, 1700] as const;

/** Escolhe 1 puzzle por faixa (±100 do centro; amplia se faltar). `rng` injetável. */
export function pickTestPuzzles(pool: Puzzle[], rng: () => number = Math.random): Puzzle[] {
  const used = new Set<string>();
  const out: Puzzle[] = [];
  for (const c of BANDAS) {
    let cand: Puzzle[] = [];
    for (const win of [100, 200, 350]) {
      cand = pool.filter((p) => !used.has(p.id) && Math.abs(p.rating - c) <= win && p.moves.length <= 4);
      if (cand.length) break;
    }
    if (!cand.length) continue;
    const p = cand[Math.floor(rng() * cand.length)];
    used.add(p.id);
    out.push(p);
  }
  return out.sort((a, b) => a.rating - b.rating);
}

export const NIVEL_MIN = 400;
export const NIVEL_MAX = 1800;

/**
 * Estima o rating do aluno pelos acertos (máxima verossimilhança numa grade de 25 em 25).
 * Puzzle do Lichess costuma ser mais "alto" que o rating de partida: desconta 100.
 */
export function estimateLevel(results: { rating: number; ok: boolean }[]): number {
  if (!results.length) return 800;
  let best = NIVEL_MIN;
  let bestLl = -Infinity;
  for (let r = NIVEL_MIN; r <= 2000; r += 25) {
    let ll = 0;
    for (const x of results) {
      const p = Math.min(0.97, Math.max(0.03, 1 / (1 + 10 ** ((x.rating - r) / 400))));
      ll += Math.log(x.ok ? p : 1 - p);
    }
    if (ll > bestLl + 1e-9) { bestLl = ll; best = r; }
  }
  const nivel = Math.round((best - 100) / 50) * 50;
  return Math.min(NIVEL_MAX, Math.max(NIVEL_MIN, nivel));
}

export function nivelNome(r: number): string {
  return r < 700 ? 'Iniciante' : r < 1000 ? 'Básico' : r < 1300 ? 'Intermediário' : r < 1600 ? 'Avançado' : 'Forte';
}

/* ---------- jogar um puzzle (estado puro) ---------- */

export interface RunState {
  fen: string;
  step: number;
  done: boolean;
  /** Último lance mostrado [de, para]. */
  last?: [string, string];
}

export interface RunStep {
  correct: boolean;
  state: RunState;
  /** Resposta do adversário a animar depois (já refletida em `state.fen`). */
  replyUci?: string;
  /** FEN logo após o lance do jogador (antes da resposta). */
  midFen?: string;
}

export function startRun(p: Puzzle): RunState {
  return { fen: p.fen, step: 0, done: false, last: [p.opponentMove.slice(0, 2), p.opponentMove.slice(2, 4)] };
}

function apply(g: Chess, uci: string): boolean {
  try { g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }); return true; } catch { return false; }
}

export function playRun(p: Puzzle, st: RunState, uci: string): RunStep {
  const chk = checkMove(p, st.step, uci);
  if (!chk.correct) return { correct: false, state: st };
  const g = new Chess(st.fen);
  if (!apply(g, uci)) return { correct: false, state: st };
  const mid = g.fen();
  const last: [string, string] = [uci.slice(0, 2), uci.slice(2, 4)];
  if (chk.finished || !chk.reply) return { correct: true, midFen: mid, state: { fen: mid, step: st.step + 1, done: true, last } };
  apply(g, chk.reply);
  return {
    correct: true,
    midFen: mid,
    replyUci: chk.reply,
    state: { fen: g.fen(), step: st.step + 2, done: false, last: [chk.reply.slice(0, 2), chk.reply.slice(2, 4)] },
  };
}

/** Lances legais no formato do tabuleiro. */
export function destsOf(fen: string): Map<string, string[]> {
  const g = new Chess(fen);
  const m = new Map<string, string[]>();
  for (const mv of g.moves({ verbose: true })) {
    const a = m.get(mv.from) ?? [];
    if (!a.includes(mv.to)) a.push(mv.to);
    m.set(mv.from, a);
  }
  return m;
}

export function sideToMove(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}
