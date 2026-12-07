// Prova de nível cronometrada: 10 posições, tempo por posição configurável, 80% para passar. Lógica pura.
import type { Exercicio, NivelCurriculo } from '../../content/escola';
import { hash, PROVA_MIN } from './escolaMetodoDados';
import type { KV } from './logic';

export const PROVA_N = 10;
export const TEMPOS_PROVA = [30, 60, 90] as const;
export const TEMPO_PADRAO = 60;
export const PROVA_TEMPO_KEY = 'xt.escola.provaSeg';

export function lerTempoProva(s: KV): number {
  try { const n = Number(s.getItem(PROVA_TEMPO_KEY)); return Number.isFinite(n) && n >= 10 && n <= 300 ? Math.round(n) : TEMPO_PADRAO; } catch { return TEMPO_PADRAO; }
}
export function salvarTempoProva(s: KV, seg: number): void { try { s.setItem(PROVA_TEMPO_KEY, String(seg)); } catch { /* sem armazenamento */ } }

/** Escolhe n posições do nível: as mais difíceis de cada lição primeiro, com sorteio estável pela semente. */
export function selecionarProva(nivel: NivelCurriculo, n: number = PROVA_N, seed = 0): Exercicio[] {
  const pool: { ex: Exercicio; rank: number; h: number }[] = [];
  for (const l of nivel.licoes) l.exercicios.forEach((ex, i) => pool.push({ ex, rank: l.exercicios.length - 1 - i, h: hash(`${seed}:${ex.id}`) }));
  pool.sort((a, b) => a.rank - b.rank || a.h - b.h);
  return pool.slice(0, n).map((p) => p.ex);
}

export type Resposta = 'certo' | 'errado' | 'tempo';
export interface NotaProva { acertos: number; total: number; pct: number; aprovado: boolean; tempoEsgotado: number }

/** Nota: só "certo" conta; tempo esgotado vale erro. Aprovado com 80% ou mais. */
export function notaProva(r: Resposta[], total: number = r.length): NotaProva {
  const acertos = r.filter((x) => x === 'certo').length;
  const pct = total > 0 ? (acertos / total) * 100 : 0;
  return { acertos, total, pct, aprovado: total > 0 && acertos / total >= PROVA_MIN - 1e-9, tempoEsgotado: r.filter((x) => x === 'tempo').length };
}

/** Segundos que faltam (nunca negativo), a partir de instantes em ms. */
export const segundosRestantes = (inicio: number, agora: number, limiteSeg: number): number => Math.max(0, Math.ceil(limiteSeg - (agora - inicio) / 1000));
export const tempoEsgotado = (inicio: number, agora: number, limiteSeg: number): boolean => segundosRestantes(inicio, agora, limiteSeg) <= 0;
export const formatarTempo = (seg: number): string => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;

/** Temas que mais apareceram nos erros da prova (mais errado primeiro, até `n`). */
export function temasErrados(res: { tema: string; ok: boolean }[], n = 3): string[] {
  const cont = new Map<string, number>();
  for (const r of res) if (!r.ok) cont.set(r.tema, (cont.get(r.tema) ?? 0) + 1);
  return [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([t]) => t);
}
