// Estado e lógica pura da tela Análise: entrada vinda do Jogar, temas dos erros, curva, setas.
import type { GameReview, MoveReview, TacticalFact } from '../../analysis';
import type { MoveClass } from '../../ui/moves';
import type { ArrowShape, SquareShape } from '../../ui/board-logic';
import { Chess, type Square } from 'chess.js';
import type { GameRef } from '../../coachclient';
import type { Seta } from '../../coach';

export type Side = 'w' | 'b';

/** Partida entregue pelo Jogar para a Análise. */
export interface ReviewInput {
  id: string;
  /** Lances em UCI, a partir da posição inicial (ou de `startFen`). */
  moves: string[];
  startFen?: string;
  student: Side;
  opponent: string;
  /** 1 vitória, 0.5 empate, 0 derrota (do aluno); null = partida importada. */
  result: 0 | 0.5 | 1 | null;
  /** Referência para o professor online (partidas do Chess.com). */
  gameRef?: GameRef;
  /** Partida entre amigos no mesmo aparelho: não vira treino nem estatística do aluno. */
  casual?: boolean;
}

const INPUT_KEY = 'xt.review.input';
const RESULT_KEY = 'xt.review.result';

interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

function store(s?: StorageLike): StorageLike | null {
  if (s) return s;
  try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; }
}

export function setReviewInput(input: ReviewInput, s?: StorageLike): void {
  const st = store(s);
  if (!st) return;
  try {
    st.setItem(INPUT_KEY, JSON.stringify(input));
    st.removeItem(RESULT_KEY);
  } catch { /* sem armazenamento */ }
}

const PGN_KEY = 'xt.review.pgn';

/** Converte a entrada do Chess.com ({pgn, color, id, gameRef}) em ReviewInput. null se o PGN não servir. */
export function inputFromPgn(raw: unknown): ReviewInput | null {
  const h = raw as { pgn?: unknown; color?: unknown; id?: unknown; fonte?: unknown; gameRef?: GameRef } | null;
  if (!h || typeof h.pgn !== 'string') return null;
  try {
    const c = new Chess();
    c.loadPgn(h.pgn);
    const moves = (c.history({ verbose: true }) as { from: string; to: string; promotion?: string }[]).map((m) => m.from + m.to + (m.promotion ?? ''));
    if (!moves.length) return null;
    const headers = c.getHeaders() as Record<string, string>;
    const student: Side = h.color === 'black' || h.color === 'b' ? 'b' : 'w';
    const res = headers.Result;
    const result = res === '1/2-1/2' ? 0.5 : res === '1-0' ? (student === 'w' ? 1 : 0) : res === '0-1' ? (student === 'b' ? 1 : 0) : null;
    const opp = student === 'w' ? headers.Black : headers.White;
    return {
      id: `${h.fonte ?? 'pgn'}-${String(h.id ?? Date.now())}`,
      moves,
      startFen: headers.FEN || undefined,
      student,
      opponent: opp && opp !== '?' ? `${opp} (Chess.com)` : 'Chess.com',
      result,
      gameRef: h.gameRef,
    };
  } catch {
    return null;
  }
}

/** Se a tela Chess.com deixou um PGN, vira a entrada atual (e a chave é consumida). */
function consumePgn(st: StorageLike | null): void {
  const raw = st?.getItem(PGN_KEY);
  if (!st || !raw) return;
  st.removeItem(PGN_KEY);
  try {
    const inp = inputFromPgn(JSON.parse(raw));
    if (inp) setReviewInput(inp, st);
  } catch { /* ignora lixo */ }
}

export function getReviewInput(s?: StorageLike): ReviewInput | null {
  try {
    consumePgn(store(s));
    const raw = store(s)?.getItem(INPUT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as ReviewInput;
    if (!v || typeof v.id !== 'string' || !Array.isArray(v.moves) || v.moves.length === 0) return null;
    return { ...v, student: v.student === 'b' ? 'b' : 'w' };
  } catch {
    return null;
  }
}

/** Guarda a análise pronta para não refazer ao voltar para a tela. */
export function cacheReview(id: string, review: GameReview, s?: StorageLike): void {
  try { store(s)?.setItem(RESULT_KEY, JSON.stringify({ id, review })); } catch { /* ignora */ }
}

export function getCachedReview(id: string, s?: StorageLike): GameReview | null {
  try {
    const raw = store(s)?.getItem(RESULT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { id: string; review: GameReview };
    return v.id === id && v.review?.lances?.length ? v.review : null;
  } catch {
    return null;
  }
}

/** Marca (por partida) que os erros já viraram itens de treino. */
export function markMistakesSaved(id: string, s?: StorageLike): boolean {
  const st = store(s);
  const key = `xt.review.saved.${id}`;
  if (!st) return false;
  if (st.getItem(key)) return true;
  try { st.setItem(key, '1'); } catch { /* ignora */ }
  return false;
}

// ---------- lances e erros ----------

const BAD: MoveClass[] = ['imprecisao', 'erro', 'capivarada'];

/** Lances do aluno que merecem conversa com o professor (imprecisão, erro, capivarada). */
export function reviewMistakes(review: GameReview, student: Side): MoveReview[] {
  return review.lances.filter((l) => l.cor === student && BAD.includes(l.classificacao));
}

/** Só os que viram item de treino (erro e capivarada). */
export function trainingMistakes(review: GameReview, student: Side): MoveReview[] {
  return reviewMistakes(review, student).filter((l) => l.classificacao !== 'imprecisao' && !!l.bestMoveUci);
}

/** Tema (nomes do Lichess, como nos puzzles) a partir dos fatos táticos do lance. */
export function mistakeTheme(m: MoveReview): string {
  const has = (list: TacticalFact[], t: TacticalFact['tipo']) => list.some((f) => f.tipo === t);
  if (m.fatos.melhorLanceGanhava.some((f) => f.tipo === 'mateEm1')) return 'mateIn1';
  if (m.mateBefore !== null && m.mateBefore > 0 && m.mateBefore <= 3 && m.cor === 'w') return 'mateIn' + Math.min(3, m.mateBefore);
  if (m.mateBefore !== null && m.mateBefore < 0 && m.cor === 'b' && -m.mateBefore <= 3) return 'mateIn' + Math.min(3, -m.mateBefore);
  if (has(m.fatos.melhorLanceGanhava, 'garfo')) return 'fork';
  if (has(m.fatos.deixouPendurado, 'pecaPendurada') || has(m.fatos.melhorLanceGanhava, 'pecaPendurada')) return 'hangingPiece';
  if (has(m.fatos.melhorLanceGanhava, 'cravada')) return 'pin';
  return m.ply <= 20 ? 'opening' : 'middlegame';
}

// ---------- tabuleiro ----------

/** Setas do lance selecionado: o lance jogado (cor pela classificação) e o melhor (verde). */
export function moveArrows(m: MoveReview): ArrowShape[] {
  const played = m.uci.slice(0, 4);
  const best = m.bestMoveUci?.slice(0, 4);
  const out: ArrowShape[] = [];
  if (best && best !== played) out.push({ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'green' });
  const tone = m.classificacao === 'capivarada' || m.classificacao === 'erro' ? 'red' : m.classificacao === 'imprecisao' ? 'yellow' : best === played ? 'green' : 'blue';
  out.push({ from: played.slice(0, 2), to: played.slice(2, 4), tone });
  return out;
}

const TONE: Record<Seta['cor'], ArrowShape['tone']> = { verde: 'green', vermelho: 'red', amarelo: 'yellow', azul: 'blue' };

export function coachArrows(setas: Seta[] | undefined): ArrowShape[] {
  return (setas ?? []).map((s) => ({ from: s.de, to: s.para, tone: TONE[s.cor] }));
}

export function coachHighlights(casas: Square[] | undefined): SquareShape[] {
  return (casas ?? []).map((c) => ({ square: c, tone: 'yellow' as const }));
}

// ---------- curva de vantagem ----------

/** Pontos "x,y" do polígono SVG da curva (win% das brancas; 100 = topo). */
export function curvePoints(curve: number[], w: number, h: number): { line: string; area: string; marker: (i: number) => { x: number; y: number } } {
  const n = Math.max(1, curve.length - 1);
  const pt = (i: number) => ({ x: (i / n) * w, y: h - (Math.min(100, Math.max(0, curve[i] ?? 50)) / 100) * h });
  const pts = curve.map((_, i) => pt(i));
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = pts.length ? `0,${h} ${line} ${w},${h}` : '';
  return { line, area, marker: pt };
}

/** Índice (0 = inicial) mais próximo de um x no gráfico. */
export function curveIndexAt(x: number, w: number, count: number): number {
  if (count <= 1) return 0;
  return Math.min(count - 1, Math.max(0, Math.round((x / w) * (count - 1))));
}

export function pairLabel(ply: number): string {
  return ply % 2 === 1 ? `${(ply + 1) / 2}.` : `${ply / 2}…`;
}

export function resultText(r: ReviewInput['result'], casual = false, student: Side = 'w'): string {
  if (casual && r !== null) {
    // entre amigos não há "você": diz quem venceu
    if (r === 0.5) return 'Empate';
    const brancas = (r === 1) === (student === 'w');
    return brancas ? 'Brancas venceram' : 'Pretas venceram';
  }
  return r === 1 ? 'Vitória' : r === 0.5 ? 'Empate' : r === 0 ? 'Derrota' : 'Partida';
}

export function pct(n: number): string {
  return `${Math.round(n)}%`;
}
