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

/* ---------- Fase H: currículo até nível mestre ---------- */

/** Áreas do radar de habilidades. */
export type Area = 'tatica' | 'finais' | 'abertura' | 'estrategia' | 'calculo';
export const AREAS: { id: Area; nome: string }[] = [
  { id: 'tatica', nome: 'Tática' },
  { id: 'finais', nome: 'Finais' },
  { id: 'abertura', nome: 'Abertura' },
  { id: 'estrategia', nome: 'Estratégia' },
  { id: 'calculo', nome: 'Cálculo' },
];

/** Exercício: o aluno joga os lances de índice par da solução; os ímpares são a resposta do adversário. */
export interface Exercicio {
  id: string;
  fen: string;
  /** Linha em SAN, começando pelo lance do aluno. */
  solucao: string[];
  tema: string;
  area: Area;
}

export interface LicaoNivel {
  id: string;
  nivel: number;
  titulo: string;
  area: Area;
  /** O que o aluno vai saber fazer no fim. */
  objetivo: string;
  /** Explicação do Clever Hans (parágrafos). */
  explicacao: string[];
  /** Nota sobre a posição de demonstração (a posição vem do exemplo resolvido). */
  demoNota: string;
  demo: Exercicio;
  /** De 5 a 10, do mais fácil ao mais difícil. */
  exercicios: Exercicio[];
  /** Partida temática contra o bot do nível. */
  partida: { fen: string; lado: 'w' | 'b'; foco: string };
}

export interface NivelCurriculo {
  n: number;
  id: string;
  nome: string;
  /** Peça-símbolo. */
  peca: string;
  /** Meta de rating (de–até); `ate` nulo = sem teto. */
  de: number;
  ate: number | null;
  resumo: string;
  licoes: LicaoNivel[];
}

/** Partida de clássico em domínio público para o treino "jogue como o mestre". */
export interface PartidaMestre {
  id: string;
  titulo: string;
  brancas: string;
  pretas: string;
  ano: number;
  /** Lado que o aluno joga (o do mestre homenageado). */
  lado: 'w' | 'b';
  /** Lances em SAN (linha principal, validada em teste). */
  lances: string[];
  resumo: string;
}
