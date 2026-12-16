// Elo a partir de resultados de partidas entre os próprios bots. Lógica pura.
// ATENÇÃO: a escala é RELATIVA (só diz quem é mais forte que quem e por quanto). Não é rating oficial.

/** Pontuação esperada de quem está `diff` pontos acima do adversário. */
export const esperado = (diff: number): number => 1 / (1 + 10 ** (-diff / 400));

/** Diferença de Elo que corresponde a uma pontuação média `p` (0–1), limitada para não ir ao infinito. */
export function eloDaPontuacao(p: number, n = 0): number {
  const folga = n > 0 ? 0.5 / (n + 1) : 0.005;
  const q = Math.min(1 - folga, Math.max(folga, p));
  return -400 * Math.log10(1 / q - 1);
}

export interface Jogo { a: string; b: string; /** pontos de `a`: 1, 0.5 ou 0 */ pontosA: number }

export interface EloAjustado { elo: number; /** erro padrão aproximado (Elo) */ erro: number; jogos: number }

/**
 * Máxima verossimilhança (Bradley-Terry com empates como meio ponto), por subida de gradiente.
 * Cada jogador ganha `priori` empates virtuais contra um adversário médio: sem isso quem vence tudo
 * iria para o infinito. A média dos Elos fica em 0.
 */
export function ajustarElo(jogos: readonly Jogo[], ids: readonly string[], priori = 1, iteracoes = 4000): Record<string, EloAjustado> {
  const r: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
  const n: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
  for (const j of jogos) { n[j.a]++; n[j.b]++; }
  for (let it = 0; it < iteracoes; it++) {
    const g: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
    for (const j of jogos) {
      const e = esperado(r[j.a] - r[j.b]);
      g[j.a] += j.pontosA - e;
      g[j.b] += (1 - j.pontosA) - (1 - e);
    }
    for (const i of ids) g[i] += priori * (0.5 - esperado(r[i]));
    let max = 0;
    for (const i of ids) {
      const passo = (g[i] / (n[i] + priori + 1)) * 120;
      r[i] += passo;
      max = Math.max(max, Math.abs(passo));
    }
    const media = ids.reduce((s, i) => s + r[i], 0) / (ids.length || 1);
    for (const i of ids) r[i] -= media;
    if (max < 1e-4) break;
  }
  const k = Math.log(10) / 400;
  const info: Record<string, number> = Object.fromEntries(ids.map((i) => [i, priori * 0.25 * k * k]));
  for (const j of jogos) {
    const e = esperado(r[j.a] - r[j.b]);
    const v = e * (1 - e) * k * k;
    info[j.a] += v; info[j.b] += v;
  }
  return Object.fromEntries(ids.map((i) => [i, { elo: r[i], erro: 1 / Math.sqrt(info[i]), jogos: n[i] }]));
}

/** Intervalo de 95% aproximado (±1,96 erros padrão) da pontuação média de `n` partidas. */
export function intervaloPontuacao(pontos: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const p = pontos / n;
  const se = Math.sqrt(Math.max(p * (1 - p), 0.25 / n) / n);
  return [Math.max(0, p - 1.96 * se), Math.min(1, p + 1.96 * se)];
}
