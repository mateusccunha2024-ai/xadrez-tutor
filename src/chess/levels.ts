export interface Level {
  id: number;
  nome: string;
  /** UCI Skill Level (0-20) */
  skill: number;
  depth: number;
  movetimeMs: number;
}

export const LEVELS: readonly Level[] = [
  { id: 1, nome: 'Iniciante', skill: 0, depth: 1, movetimeMs: 100 },
  { id: 2, nome: 'Fácil', skill: 3, depth: 4, movetimeMs: 200 },
  { id: 3, nome: 'Médio', skill: 7, depth: 7, movetimeMs: 400 },
  { id: 4, nome: 'Difícil', skill: 10, depth: 9, movetimeMs: 700 },
  { id: 5, nome: 'Forte (~1500)', skill: 13, depth: 12, movetimeMs: 1000 },
  // Stockfish "de verdade": mais tempo de cálculo e força quase total (o celular pensa um pouco mais)
  { id: 6, nome: 'Stockfish Avançado (~1800)', skill: 16, depth: 14, movetimeMs: 1500 },
  { id: 7, nome: 'Stockfish Expert (~2200)', skill: 19, depth: 16, movetimeMs: 2200 },
  { id: 8, nome: 'Stockfish Máximo', skill: 20, depth: 20, movetimeMs: 3000 },
];

/** Profundidade da dica (leve para celular fraco). */
export const HINT_DEPTH = 12;
/** Profundidade da barra de avaliação. */
export const EVAL_DEPTH = 10;
