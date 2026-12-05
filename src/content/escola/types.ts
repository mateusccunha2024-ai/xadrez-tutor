export type Nivel = 'iniciante' | 'intermediario' | 'avancado';
export type TrilhaId = 'fundamentos' | 'aberturas-brancas' | 'aberturas-pretas' | 'gambitos' | 'estrategia' | 'armadilhas';

/** Formato compacto de autoria: `m` = lances SAN separados por espaço; `n` = comentário por lance (1 = primeiro lance). */
export interface RawCard {
  id: string;
  t: string;
  n: 'i' | 'm' | 'a';
  r: string;
  k: string[];
  s: 'w' | 'b';
  m: string;
  c: Record<number, string>;
}

export interface Licao {
  id: string;
  trilha: TrilhaId;
  titulo: string;
  nivel: Nivel;
  resumo: string;
  ideias: string[];
  lado: 'w' | 'b';
  /** Linha principal em SAN. */
  lance: string[];
  /** Comentário do Clever Hans por lance (índice do lance, base 0). */
  notas: Record<number, string>;
}

export const TRILHAS: { id: TrilhaId; nome: string; sub: string }[] = [
  { id: 'fundamentos', nome: 'Fundamentos', sub: 'As regras de ouro do xadrez' },
  { id: 'aberturas-brancas', nome: 'Aberturas de brancas', sub: 'Para quem começa jogando' },
  { id: 'aberturas-pretas', nome: 'Aberturas de pretas', sub: 'Respostas sólidas e combativas' },
  { id: 'gambitos', nome: 'Gambitos', sub: 'Sacrifique um peão por iniciativa' },
  { id: 'estrategia', nome: 'Estratégia e planos', sub: 'Planos típicos do meio-jogo' },
  { id: 'armadilhas', nome: 'Armadilhas famosas', sub: 'Aplique e evite' },
];

export const NIVEL_NOME: Record<Nivel, string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
