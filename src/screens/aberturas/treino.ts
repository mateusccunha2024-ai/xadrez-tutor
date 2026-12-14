// Progresso e bots do treino de aberturas. Puro (o armazenamento é injetado).
import { filhosDa, idLinha, type No } from '../../content/aberturas/arvore';
import { review, type TrainingItem } from '../../progress/srs';

/** Vai para a conta como as outras chaves `xt.`. */
export const ABERTURAS_KEY = 'xt.aberturas';
export interface Feito { stage: number; due: number; lapses: number; at: number }
export type Progresso = Record<string, Feito>;
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function lerProgresso(s: KV): Progresso {
  try {
    const v = JSON.parse(s.getItem(ABERTURAS_KEY) ?? '{}') as Record<string, Partial<Feito>>;
    const out: Progresso = {};
    for (const [k, f] of Object.entries(v ?? {})) {
      if (typeof f?.stage === 'number' && typeof f.due === 'number') out[k] = { stage: f.stage, due: f.due, lapses: f.lapses ?? 0, at: f.at ?? 0 };
    }
    return out;
  } catch { return {}; }
}

/** Aprendida = já completada sem erro e sem tropeço depois. */
export const aprendida = (p: Progresso, id: string): boolean => (p[id]?.stage ?? 0) > 0;

export function registrarLinha(p: Progresso, id: string, semErro: boolean, agora: number): Progresso {
  const a = p[id] ?? { stage: 0, due: agora, lapses: 0, at: 0 };
  const item: TrainingItem = { id, fen: '', bestMove: '', theme: '', criadoEm: agora, stage: a.stage, due: a.due, lapses: a.lapses };
  const r = review(item, semErro, agora);
  return { ...p, [id]: { stage: r.stage, due: r.due, lapses: r.lapses, at: agora } };
}

export function gravarLinha(s: KV, id: string, semErro: boolean, agora = Date.now()): Progresso {
  const p = registrarLinha(lerProgresso(s), id, semErro, agora);
  try { s.setItem(ABERTURAS_KEY, JSON.stringify(p)); } catch { /* sem armazenamento */ }
  return p;
}

export const vencidas = (p: Progresso, agora: number): string[] =>
  Object.keys(p).filter((id) => p[id].due <= agora).sort((a, b) => p[a].due - p[b].due);

/** Há alguma variante desta família ainda não treinada abaixo deste lance? */
function temNova(no: No, familia: string, sans: string[], p: Progresso): boolean {
  if (no.nome?.split(':')[0] === familia && !p[idLinha(sans)]) return true;
  return filhosDa(no, familia).some((f) => temNova(f, familia, [...sans, f.san], p));
}

/**
 * Bot variado: sorteia uma resposta da teoria. Pesa mais as populares (raiz do nº de linhas) e triplica as que
 * ainda levam a variantes não treinadas. `null` = a árvore acabou (entra o Stockfish).
 */
export function lanceVariado(no: No, familia: string, sans: readonly string[], p: Progresso, rng: () => number = Math.random): No | null {
  const op = filhosDa(no, familia);
  if (!op.length) return null;
  const pesos = op.map((f) => Math.sqrt(f.n) * (temNova(f, familia, [...sans, f.san], p) ? 3 : 1));
  let x = rng() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < op.length; i++) { x -= pesos[i]; if (x <= 0) return op[i]; }
  return op[op.length - 1];
}

/**
 * Lances aceitos na posição: dentro do prefixo (até a família começar) ou no bot perfeito, só o da linha;
 * depois, no variado, qualquer lance da teoria. O 1º é o que se mostra quando o aluno erra.
 */
export function esperados(roteiro: readonly string[], i: number, no: No, familia: string): string[] {
  if (i < roteiro.length) return [roteiro[i]];
  return filhosDa(no, familia).map((f) => f.san);
}
