// Bots de treino da Escola (H3): um por nível do currículo. Lógica pura; quem fala com o motor é a tela.
// Níveis 1–3 e 6: Stockfish limitado com personalidade (src/bots/personalities.ts). 4–5: Maia (jogo "humano").
// 7–8: Stockfish quase inteiro. Ratings são aproximados.
import type { MaiaLevel } from './maia';

export interface BotTreino {
  nivel: number;
  id: string;
  nome: string;
  avatar: string;
  rating: number;
  motor: 'persona' | 'maia' | 'stockfish';
  /** Personalidade (motor 'persona'). */
  persona?: string;
  /** Faixa do Maia (motor 'maia'). */
  maia?: MaiaLevel;
  skill: number;
  depth: number;
  movetimeMs: number;
  descricao: string;
}

export const BOTS_TREINO: readonly BotTreino[] = [
  { nivel: 1, id: 'treino-1', nome: 'Pipo', avatar: '🐣', rating: 600, motor: 'persona', persona: 'pipo', skill: 1, depth: 2, movetimeMs: 100, descricao: 'Joga rápido e às vezes esquece uma peça. Bom para pegar confiança.' },
  { nivel: 2, id: 'treino-2', nome: 'Dora', avatar: '🛡️', rating: 1000, motor: 'persona', persona: 'dora', skill: 5, depth: 6, movetimeMs: 300, descricao: 'Defensiva: gosta de trocas e deixa as peças seguras.' },
  { nivel: 3, id: 'treino-3', nome: 'Rex', avatar: '🦖', rating: 1250, motor: 'persona', persona: 'rex', skill: 8, depth: 8, movetimeMs: 450, descricao: 'Ataca e dá xeque sempre que pode. Treine sua defesa.' },
  { nivel: 4, id: 'treino-4', nome: 'Maia 1500', avatar: '🧠', rating: 1500, motor: 'maia', maia: 1500, skill: 12, depth: 10, movetimeMs: 700, descricao: 'Joga como um jogador humano de clube de 1500.' },
  { nivel: 5, id: 'treino-5', nome: 'Maia 1900', avatar: '🧠', rating: 1900, motor: 'maia', maia: 1900, skill: 16, depth: 11, movetimeMs: 900, descricao: 'Joga como um jogador humano forte, com erros de gente.' },
  { nivel: 6, id: 'treino-6', nome: 'Vera', avatar: '👑', rating: 1900, motor: 'persona', persona: 'vera', skill: 18, depth: 12, movetimeMs: 1100, descricao: 'Clássica e precisa: quase sempre o melhor lance.' },
  { nivel: 7, id: 'treino-7', nome: 'Mestre', avatar: '♞', rating: 2200, motor: 'stockfish', skill: 20, depth: 14, movetimeMs: 1200, descricao: 'Stockfish limitado a profundidade 14. Quase não erra tática.' },
  { nivel: 8, id: 'treino-8', nome: 'Grande Mestre', avatar: '♛', rating: 2400, motor: 'stockfish', skill: 20, depth: 16, movetimeMs: 1800, descricao: 'Stockfish em força quase total. Cada imprecisão é punida.' },
];

export const botDoNivel = (n: number): BotTreino => BOTS_TREINO[Math.min(BOTS_TREINO.length, Math.max(1, Math.round(n))) - 1];
