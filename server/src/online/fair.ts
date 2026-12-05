/**
 * Fair Play online: MARCA para revisão humana, nunca bane sozinho.
 * Sinais por jogador (só dá para medir o que o servidor enxerga: lances e tempo por lance):
 *  - tempo-uniforme: 15+ lances com tempo quase constante (coef. de variação < 0,2) e média acima de 1 s.
 *  - rapido-complexas: 12+ lances em menos de 0,5 s em posições com 25+ lances legais, em 60%+ dessas posições.
 *  - precisao: precisão (perda média de centipeões) NÃO é calculada aqui: o Cloudflare Workers não roda o Stockfish.
 *    O registro da partida (lances + tempos) fica guardado para o dono rodar o motor offline: ver docs/ONLINE.md.
 */
export interface LanceTempo {
  cor: 'b' | 'p';
  ms: number;
  legais: number;
}
export interface AnaliseCor {
  lances: number;
  mediaMs: number;
  cv: number;
  sinais: string[];
}

export function analisarCor(lances: LanceTempo[], cor: 'b' | 'p'): AnaliseCor {
  const meus = lances.filter((l) => l.cor === cor);
  const n = meus.length;
  const media = n ? meus.reduce((a, l) => a + l.ms, 0) / n : 0;
  const dp = n ? Math.sqrt(meus.reduce((a, l) => a + (l.ms - media) ** 2, 0) / n) : 0;
  const cv = media > 0 ? dp / media : 0;
  const sinais: string[] = [];
  if (n >= 15 && media > 1000 && cv < 0.2) sinais.push('tempo-uniforme');
  const complexas = meus.filter((l) => l.legais >= 25);
  const rapidas = complexas.filter((l) => l.ms < 500);
  if (rapidas.length >= 12 && rapidas.length / complexas.length >= 0.6) sinais.push('rapido-complexas');
  return { lances: n, mediaMs: Math.round(media), cv: Math.round(cv * 1000) / 1000, sinais };
}
