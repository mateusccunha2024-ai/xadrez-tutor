// Personalidades de bot (F7): seis bots originais sobre o Stockfish (MultiPV) com pesos por estilo.
// Lógica pura: o motor entrega os melhores lances e a personalidade escolhe entre eles.
import { Chess, type Move } from 'chess.js';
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
  /** Quantas linhas pedir ao motor. */
  multiPv: number;
  /** Só considera lances até tantos cp piores que o melhor. */
  tolerancia: number;
  /** Chance de ignorar a tolerância e jogar uma das linhas fracas (distração). */
  distracao: number;
  skill: number;
  depth: number;
  movetimeMs: number;
}

export const PERSONALIDADES: readonly Personalidade[] = [
  { id: 'pipo', nome: 'Pipo', avatar: '🐣', rating: 600, estilo: 'distraido', descricao: 'Iniciante distraído: joga rápido e às vezes esquece uma peça.', pesos: { captura: 30, xeque: 20, troca: 0, seguranca: 0, peao: 10 }, multiPv: 4, tolerancia: 150, distracao: 0.3, skill: 1, depth: 2, movetimeMs: 100 },
  { id: 'dora', nome: 'Dora', avatar: '🛡️', rating: 1000, estilo: 'defensivo', descricao: 'Defensiva: gosta de trocas e de deixar as peças seguras.', pesos: { captura: 10, xeque: 0, troca: 60, seguranca: 50, peao: 0 }, multiPv: 3, tolerancia: 60, distracao: 0.05, skill: 5, depth: 6, movetimeMs: 300 },
  { id: 'rex', nome: 'Rex', avatar: '🦖', rating: 1250, estilo: 'agressivo', descricao: 'Agressivo: ataca, captura e dá xeque sempre que pode.', pesos: { captura: 60, xeque: 70, troca: 0, seguranca: -20, peao: 0 }, multiPv: 3, tolerancia: 80, distracao: 0.03, skill: 8, depth: 8, movetimeMs: 450 },
  { id: 'lia', nome: 'Lia', avatar: '🧭', rating: 1500, estilo: 'posicional', descricao: 'Posicional: constrói devagar, com peões e peças bem colocadas.', pesos: { captura: 0, xeque: -10, troca: 15, seguranca: 30, peao: 30 }, multiPv: 3, tolerancia: 40, distracao: 0, skill: 12, depth: 10, movetimeMs: 700 },
  { id: 'nico', nome: 'Nico', avatar: '⚡', rating: 1700, estilo: 'tatico', descricao: 'Tático: procura xeques e capturas para complicar o jogo.', pesos: { captura: 45, xeque: 55, troca: 0, seguranca: 0, peao: 0 }, multiPv: 3, tolerancia: 30, distracao: 0, skill: 15, depth: 11, movetimeMs: 900 },
  { id: 'vera', nome: 'Vera', avatar: '👑', rating: 1900, estilo: 'classico', descricao: 'Clássica: equilibrada e precisa, quase sempre o melhor lance.', pesos: { captura: 5, xeque: 0, troca: 10, seguranca: 10, peao: 5 }, multiPv: 2, tolerancia: 20, distracao: 0, skill: 18, depth: 12, movetimeMs: 1100 },
];

/** Bots criados em tempo de execução (ex.: "Espelho", que imita o aluno). */
let extras: Personalidade[] = [];
export function registrarExtras(lista: Personalidade[]): void { extras = lista; }
export const todasPersonalidades = (): Personalidade[] => [...PERSONALIDADES, ...extras];

export function personalidadePorId(id: string): Personalidade | undefined {
  if (id.startsWith('liga-')) return BOTS_LIGA.find((p) => p.id === id);
  return PERSONALIDADES.find((p) => p.id === id) ?? extras.find((p) => p.id === id);
}

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export interface Candidato {
  uci: string;
  /** Avaliação em cp do ponto de vista de quem joga (mate já convertido). */
  cp: number;
  captura: boolean;
  xeque: boolean;
  troca: boolean;
  seguro: boolean;
  peao: boolean;
}

export interface LinhaMotor { uci: string; scoreCp: number | null; mate: number | null }

/** Descreve cada linha do motor (captura? xeque? troca? casa segura?) para a personalidade pontuar. */
export function descreverCandidatos(fen: string, linhas: readonly LinhaMotor[]): Candidato[] {
  const out: Candidato[] = [];
  for (const l of linhas) {
    const chess = new Chess(fen);
    let m: Move;
    try { m = chess.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] }); } catch { continue; }
    const cp = l.mate !== null ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : l.scoreCp ?? 0;
    const captura = !!m.captured;
    const troca = captura && Math.abs((VALOR[m.captured!] ?? 0) - (VALOR[m.piece] ?? 0)) <= 1;
    const seguro = !chess.isAttacked(m.to, chess.turn());
    out.push({ uci: l.uci, cp, captura, xeque: chess.inCheck(), troca, seguro, peao: m.piece === 'p' });
  }
  return out;
}

/** Nota do lance para a personalidade: avaliação do motor + bônus de estilo. */
export function notaDoLance(c: Candidato, p: Personalidade): number {
  const w = p.pesos;
  return c.cp + (c.captura ? w.captura : 0) + (c.xeque ? w.xeque : 0) + (c.troca ? w.troca : 0) + (c.seguro ? w.seguranca : 0) + (c.peao ? w.peao : 0);
}

/**
 * Escolhe o lance. Só entram os que não são piores que `tolerancia` cp em relação ao melhor;
 * entre eles vence a maior nota de estilo. Com chance `distracao`, o bot "se distrai" e
 * joga qualquer uma das linhas (inclusive as fracas). `rng` devolve [0,1).
 */
export function escolherLance(cands: readonly Candidato[], p: Personalidade, rng: () => number = Math.random): string | null {
  if (cands.length === 0) return null;
  if (cands.length > 1 && p.distracao > 0 && rng() < p.distracao) {
    return cands[Math.min(cands.length - 1, Math.floor(rng() * cands.length))].uci;
  }
  const melhor = Math.max(...cands.map((c) => c.cp));
  const ok = cands.filter((c) => c.cp >= melhor - p.tolerancia);
  let escolhido = ok[0];
  let nota = -Infinity;
  for (const c of ok) {
    const n = notaDoLance(c, p);
    if (n > nota) { nota = n; escolhido = c; }
  }
  return escolhido.uci;
}
