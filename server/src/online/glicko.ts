/**
 * Glicko (Glicko-1), escrito a partir do artigo "The Glicko System" de Mark Glickman — o sistema
 * que a central de ajuda do Chess.com diz usar. Cada partida valendo é um período de avaliação
 * (o rating muda logo depois de cada jogo). Fontes e escolhas: docs/RATING.md.
 */
export interface Rating {
  rating: number;
  rd: number;
  /** Sobra do Glicko-2 antigo: guardado e repassado sem uso (APKs e dados antigos). */
  vol: number;
}
export interface Jogo {
  rating: number;
  rd: number;
  score: number; // 1 vitória, 0.5 empate, 0 derrota
}

/** Conta nova: 100 em cada ritmo, com RD máximo (rating provisório, que anda rápido). */
export const INICIAL: Rating = { rating: 100, rd: 350, vol: 0.06 };
export const PISO = 100;
export const RD_MAX = 350;
/** Limite inferior do RD (o rating nunca fica "travado"). */
export const RD_MIN = 30;
/** Acima disto o rating é provisório (mostra "?"). */
export const RD_PROVISORIO = 110;
/** c do exemplo do artigo (RD 50 volta a 350 em 100 períodos: c ≈ 34,6); aqui o período de inatividade é 1 semana. */
export const C = 34.6;
export const PERIODO_MS = 7 * 86400_000;

const Q = Math.LN10 / 400;
const g = (rd: number) => 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
const E = (r: number, rj: number, rdj: number) => 1 / (1 + 10 ** ((-g(rdj) * (r - rj)) / 400));

/** RD depois de `ms` sem jogar: sobe com o tempo (passo 1 do artigo), até RD_MAX. */
export function rdComTempo(rd: number, ms: number): number {
  if (!(ms > 0)) return rd;
  return Math.min(RD_MAX, Math.sqrt(rd * rd + C * C * (ms / PERIODO_MS)));
}

/** Chance esperada de `a` contra `b` (0 a 1). */
export function esperado(a: Pick<Rating, 'rating' | 'rd'>, b: Pick<Rating, 'rating' | 'rd'>): number {
  return E(a.rating, b.rating, b.rd);
}

/** Glicko puro (sem piso nem limites) — o que o artigo calcula. */
export function glicko(p: Pick<Rating, 'rating' | 'rd'>, jogos: Jogo[]): { rating: number; rd: number } {
  if (!jogos.length) return { rating: p.rating, rd: p.rd };
  let somaD2 = 0;
  let soma = 0;
  for (const j of jogos) {
    const gj = g(j.rd);
    const e = E(p.rating, j.rating, j.rd);
    somaD2 += gj * gj * e * (1 - e);
    soma += gj * (j.score - e);
  }
  const d2 = 1 / (Q * Q * somaD2);
  const den = 1 / (p.rd * p.rd) + 1 / d2;
  return { rating: p.rating + (Q / den) * soma, rd: Math.sqrt(1 / den) };
}

/** Rating novo depois das partidas, com piso de 100 e RD entre RD_MIN e RD_MAX. */
export function atualizar(p: Rating, jogos: Jogo[]): Rating {
  const n = glicko(p, jogos);
  return {
    rating: Math.max(PISO, n.rating),
    rd: Math.min(RD_MAX, Math.max(RD_MIN, n.rd)),
    vol: p.vol,
  };
}

/** Quanto o rating (arredondado) muda em vitória, empate e derrota contra `op`. */
export function previsao(eu: Pick<Rating, 'rating' | 'rd'>, op: Pick<Rating, 'rating' | 'rd'>): { vitoria: number; empate: number; derrota: number } {
  const d = (score: number) => Math.round(atualizar({ ...eu, vol: 0 }, [{ rating: op.rating, rd: op.rd, score }]).rating) - Math.round(eu.rating);
  return { vitoria: d(1), empate: d(0.5), derrota: d(0) };
}

/** Faixa de rating aceita na fila: 100 no início, +50 a cada 10 s de espera, no máximo 500. */
export function faixaFila(esperaMs: number): number {
  return Math.min(500, 100 + 50 * Math.floor(esperaMs / 10_000));
}
