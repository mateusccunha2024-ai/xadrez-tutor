// Lógica do tutorial (pura): quais guias existem, onde abrem e o que já foi visto. Os textos ficam em guias.ts, sob demanda.

/** `xt.` = vai no progresso da conta; o merge une as listas, então "já vi" num aparelho vale nos outros. */
export const TUTORIAL_KEY = 'xt.tutorial';
export const EVENTO_TUTORIAL = 'xt:tutorial';

export type GuiaId = 'tour' | 'liga' | 'rating' | 'baus' | 'missoes' | 'escola' | 'aberturas' | 'premove' | 'presencial';

/** Ordem e nomes na central "Como funciona". */
export const GUIAS_CENTRAL: { id: Exclude<GuiaId, 'tour'>; nome: string }[] = [
  { id: 'escola', nome: 'Escola e faixas' },
  { id: 'aberturas', nome: 'Aberturas' },
  { id: 'liga', nome: 'Liga e pontos' },
  { id: 'rating', nome: 'Rating por ritmo' },
  { id: 'missoes', nome: 'Missões e XP' },
  { id: 'baus', nome: 'Baús e raridades' },
  { id: 'premove', nome: 'Pré-lance' },
  { id: 'presencial', nome: 'Modo presencial' },
];

/** Guias da tela atual, na ordem em que aparecem. */
export function guiasDaRota(path: string, query: Record<string, string> = {}): GuiaId[] {
  switch (path) {
    case '/': return ['missoes'];
    case '/train': return query.aba === 'escola' ? ['escola'] : !query.aba || query.aba === 'puzzles' ? ['liga'] : [];
    case '/aberturas': return ['aberturas'];
    case '/rankings': return ['liga'];
    case '/colecao': return ['baus'];
    case '/online': return ['rating', 'premove'];
    case '/play': return ['presencial', 'premove'];
    default: return [];
  }
}

type KV = Pick<Storage, 'getItem' | 'setItem'>;

export function lerVistos(s: KV): Set<string> {
  try {
    const v = JSON.parse(s.getItem(TUTORIAL_KEY) ?? '{}') as { vistos?: unknown };
    return new Set(Array.isArray(v?.vistos) ? v.vistos.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}

export function marcarVistos(s: KV, ids: readonly GuiaId[]): void {
  const v = lerVistos(s);
  const antes = v.size;
  for (const id of ids) v.add(id);
  if (v.size === antes) return;
  try { s.setItem(TUTORIAL_KEY, JSON.stringify({ vistos: [...v].sort() })); } catch { /* sem armazenamento */ }
}

/**
 * O que abre sozinho nesta tela. Primeiro o tour, no Início; enquanto ele não foi visto, nenhum guia abre.
 * `tourAgora`: o tour foi mostrado nesta abertura do app (o guia do Início espera a próxima, para não emendar dois).
 */
export function abrirSozinho(path: string, query: Record<string, string>, vistos: ReadonlySet<string>, tourAgora: boolean): GuiaId[] {
  if (!vistos.has('tour')) return path === '/' ? ['tour'] : [];
  if (path === '/' && tourAgora) return [];
  return guiasDaRota(path, query).filter((id) => !vistos.has(id));
}

/** Próximo índice de passo, ou null quando acabou (fecha). */
export function andar(i: number, delta: 1 | -1, total: number): number | null {
  const n = i + delta;
  if (n >= total) return null;
  return Math.max(0, n);
}

export interface Caixa { left: number; top: number; width: number; height: number }

/** Onde o balão fica: abaixo do alvo se couber, senão acima; sempre dentro da janela. Sem alvo: no centro. */
export function posicaoBalao(alvo: Caixa | null, balao: { w: number; h: number }, janela: { w: number; h: number }, folga = 12): { left: number; top: number } {
  const lim = (v: number, max: number) => Math.round(Math.max(8, Math.min(v, max)));
  const maxL = janela.w - balao.w - 8, maxT = janela.h - balao.h - 8;
  if (!alvo) return { left: lim((janela.w - balao.w) / 2, maxL), top: lim((janela.h - balao.h) / 2, maxT) };
  const abaixo = alvo.top + alvo.height + folga;
  const acima = alvo.top - folga - balao.h;
  const top = abaixo + balao.h <= janela.h - 8 ? abaixo : acima;
  return { left: lim(alvo.left + alvo.width / 2 - balao.w / 2, maxL), top: lim(top, maxT) };
}
