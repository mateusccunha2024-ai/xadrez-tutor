// Personalidades de bot (F7): seis bots originais sobre o Stockfish (MultiPV) com pesos por estilo.
// Lógica pura. A escolha do lance (estilo, tolerância, distração) está em forca.ts.
import { BOTS_LIGA } from './liga';

export type Estilo = 'distraido' | 'defensivo' | 'agressivo' | 'posicional' | 'tatico' | 'classico';

export interface Pesos {
  /** Bônus (em centipeões) por capturar. */
  captura: number;
  /** Bônus por dar xeque. */
  xeque: number;
  /** Bônus por trocar peças de valor parecido. */
  troca: number;
  /** Bônus por deixar a peça movida em casa segura. */
  seguranca: number;
  /** Bônus por mover peão (estrutura/espaço). */
  peao: number;
}

export interface Personalidade {
  id: string;
  nome: string;
  /** Emoji simples (avatar original). */
  avatar: string;
  rating: number;
  estilo: Estilo;
  descricao: string;
  pesos: Pesos;
  /** Quantas linhas o bot considera (pedidas ao motor). */
  multiPv: number;
  /** Só considera lances até tantos cp piores que o melhor. */
  tolerancia: number;
  /** Chance de um deslize plausível (um lance pior que o melhor, mas que parece bom). */
  distracao: number;
  skill: number;
  depth: number;
  movetimeMs: number;
}

/**
 * Os seis personagens. Cada um tem rating, estilo (`pesos`) e parâmetros de busca/escolha próprios,
 * TODOS respeitados no jogo (ver `perfilDaPersonalidade` em forca.ts). Os ratings são estimativas
 * até a validação em partidas reais (docs/BOTS.md).
 * Estilo no tabuleiro: Pipo larga peças e vive de capturas; Dora troca e protege; Rex ataca aceitando
 * lances um pouco piores; Lia escolhe peões e casas seguras; Nico calcula mais fundo atrás de táticas;
 * Vera joga o lance preciso, quase sempre o melhor.
 */
export const PERSONALIDADES: readonly Personalidade[] = [
  { id: 'pipo', nome: 'Pipo', avatar: '🐣', rating: 600, estilo: 'distraido', descricao: 'Iniciante distraído: gosta de capturar, joga rápido e às vezes esquece uma peça solta.', pesos: { captura: 35, xeque: 25, troca: 0, seguranca: -15, peao: 5 }, multiPv: 12, tolerancia: 260, distracao: 0.22, skill: 0, depth: 2, movetimeMs: 150 },
  { id: 'dora', nome: 'Dora', avatar: '🛡️', rating: 1000, estilo: 'defensivo', descricao: 'Defensiva: gosta de trocas, deixa as peças seguras e raramente se distrai.', pesos: { captura: 5, xeque: -10, troca: 60, seguranca: 55, peao: 0 }, multiPv: 8, tolerancia: 90, distracao: 0.04, skill: 5, depth: 4, movetimeMs: 350 },
  { id: 'rex', nome: 'Rex', avatar: '🦖', rating: 1250, estilo: 'agressivo', descricao: 'Agressivo: toma a iniciativa, captura e dá xeque, mesmo quando há um lance mais calmo.', pesos: { captura: 55, xeque: 65, troca: 0, seguranca: -25, peao: 0 }, multiPv: 8, tolerancia: 95, distracao: 0.04, skill: 8, depth: 5, movetimeMs: 450 },
  { id: 'lia', nome: 'Lia', avatar: '🧭', rating: 1500, estilo: 'posicional', descricao: 'Estratégica: constrói devagar, com peões e peças bem colocadas, e evita complicações.', pesos: { captura: 0, xeque: -10, troca: 15, seguranca: 30, peao: 30 }, multiPv: 6, tolerancia: 40, distracao: 0, skill: 12, depth: 7, movetimeMs: 700 },
  { id: 'nico', nome: 'Nico', avatar: '⚡', rating: 1700, estilo: 'tatico', descricao: 'Tático: calcula fundo atrás de xeques e capturas para complicar o jogo.', pesos: { captura: 45, xeque: 55, troca: 0, seguranca: 0, peao: 0 }, multiPv: 5, tolerancia: 28, distracao: 0, skill: 15, depth: 10, movetimeMs: 900 },
  { id: 'vera', nome: 'Vera', avatar: '👑', rating: 1900, estilo: 'classico', descricao: 'Precisa: equilibrada e consistente, quase sempre o melhor lance.', pesos: { captura: 5, xeque: 0, troca: 10, seguranca: 10, peao: 5 }, multiPv: 2, tolerancia: 15, distracao: 0, skill: 18, depth: 12, movetimeMs: 1100 },
];

/** Bots criados em tempo de execução (ex.: "Espelho", que imita o aluno). */
let extras: Personalidade[] = [];
export function registrarExtras(lista: Personalidade[]): void { extras = lista; }
export const todasPersonalidades = (): Personalidade[] => [...PERSONALIDADES, ...extras];

export function personalidadePorId(id: string): Personalidade | undefined {
  if (id.startsWith('liga-')) return BOTS_LIGA.find((p) => p.id === id);
  return PERSONALIDADES.find((p) => p.id === id) ?? extras.find((p) => p.id === id);
}
