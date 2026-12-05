/**
 * Estatística por tema tático com decaimento exponencial (meia-vida de 30 dias):
 * resultados antigos pesam menos. Valores guardados já decaídos até `atualizadoEm`.
 */
export const HALF_LIFE_DAYS = 30;
const DAY_MS = 86_400_000;

export interface ThemeStats {
  acertos: number;
  erros: number;
  atualizadoEm: number;
}

function decayFactor(from: number, to: number): number {
  const days = Math.max(0, to - from) / DAY_MS;
  return 0.5 ** (days / HALF_LIFE_DAYS);
}

export function record(
  stats: Record<string, ThemeStats>,
  theme: string,
  correct: boolean,
  now: number,
): Record<string, ThemeStats> {
  const cur = stats[theme];
  const f = cur ? decayFactor(cur.atualizadoEm, now) : 0;
  const acertos = (cur?.acertos ?? 0) * f + (correct ? 1 : 0);
  const erros = (cur?.erros ?? 0) * f + (correct ? 0 : 1);
  return { ...stats, [theme]: { acertos, erros, atualizadoEm: now } };
}

/** Taxa de erro suavizada (prior de Laplace); 0.5 sem dados. */
export function errorRate(s: ThemeStats | undefined, now: number): number {
  if (!s) return 0.5;
  const f = decayFactor(s.atualizadoEm, now);
  const e = s.erros * f;
  const a = s.acertos * f;
  return (e + 1) / (e + a + 2);
}

export function weakestThemes(stats: Record<string, ThemeStats>, n: number, now: number): string[] {
  if (n <= 0) return [];
  return Object.keys(stats)
    .map((t) => ({ t, r: errorRate(stats[t], now) }))
    .sort((a, b) => b.r - a.r || a.t.localeCompare(b.t))
    .slice(0, n)
    .map((x) => x.t);
}
