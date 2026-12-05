import type { Color, PieceSymbol } from 'chess.js';

/** Nome do professor (mascote original). Troque aqui. */
export const COACH_NAME = 'Mestre Bispo';

/** Hash simples e determinístico (mulberry-ish) para escolher frases por semente. */
function hash(n: number): number {
  let x = (n | 0) + 0x6d2b79f5;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return (x ^ (x >>> 14)) >>> 0;
}

/** Inteiro pseudoaleatório determinístico. */
export function rnd(seed: number, salt = 0): number {
  return hash(seed * 7919 + salt * 104729);
}

/** Escolhe uma variação pela semente. `salt` separa chamadas diferentes na mesma fala. */
export function pick<T>(list: readonly T[], seed = 0, salt = 0): T {
  if (list.length === 0) throw new Error('lista vazia');
  return list[rnd(seed, salt) % list.length];
}

/** Tom: caloroso, brasileiro, curto (≤ 20 palavras por frase), nunca humilha. */
export const FRASES = {
  saudacao: [
    `Oi! Eu sou o ${COACH_NAME}. Bora jogar xadrez juntos?`,
    `E aí! ${COACH_NAME} aqui. Pronto para aprender hoje?`,
    `Bem-vindo de volta! Vamos treinar um pouquinho.`,
  ],
  otimo: ['Ótimo lance! Era exatamente isso.', 'Muito bem! Você achou o melhor caminho.', 'Boa! Lance de mestre.'],
  bom: ['Bom lance. Segue firme.', 'Lance sólido. Continue assim.', 'Gostei! Bem jogado.'],
  imprecisao: [
    'Imprecisão. Nada grave, dá para melhorar.',
    'Quase! Existia um lance um pouco melhor.',
    'Jogável, mas dava para mais.',
  ],
  erro: [
    'Esse lance foi um erro, mas a gente aprende com ele.',
    'Opa, aqui escapou algo. Vamos entender juntos.',
    'Erro acontece. Vamos ver o que mudou.',
  ],
  capivarada: [
    'Capivarada! Calma, todo mundo passa por isso.',
    'Essa doeu, mas faz parte. Vamos olhar juntos.',
    'Eita, momento difícil. Respira e olha comigo.',
  ],
  acerto: ['É isso mesmo! Bom olho.', 'Acertou! Você está pegando o jeito.', 'Isso aí! Raciocínio certeiro.'],
  quase: ['Quase! Vou te dar uma dica.', 'Não foi dessa vez. Olha esta dica.', 'Tudo bem, errar faz parte. Uma dica:'],
  revela: ['Vou mostrar a resposta.', 'Sem problema. Olha só o que acontecia.', 'Vamos ver juntos.'],
  fechamento: ['Bora para o próximo?', 'Seguimos! Você está evoluindo.', 'Boa. Vamos continuar?'],
  aula: ['Hoje a aula é curtinha e boa.', 'Separei uma aula de uns dez minutos.', 'Aula do dia pronta. Vamos nessa?'],
} as const;

export type Situacao = keyof typeof FRASES;

export function frase(situacao: Situacao, seed = 0, salt = 0): string {
  return pick(FRASES[situacao], seed, salt);
}

interface Peca {
  nome: string;
  fem: boolean;
}

export const PECAS: Record<PieceSymbol, Peca> = {
  p: { nome: 'peão', fem: false },
  n: { nome: 'cavalo', fem: false },
  b: { nome: 'bispo', fem: false },
  r: { nome: 'torre', fem: true },
  q: { nome: 'dama', fem: true },
  k: { nome: 'rei', fem: false },
};

export type Dono = 'meu' | 'adv' | 'neutro';

/** "seu cavalo em f3", "a torre adversária em a8", "bispo em c4". */
export function descPeca(tipo: PieceSymbol, casa: string, dono: Dono = 'neutro'): string {
  const p = PECAS[tipo];
  if (dono === 'meu') return `${p.fem ? 'sua' : 'seu'} ${p.nome} em ${casa}`;
  if (dono === 'adv') return `${p.fem ? 'a' : 'o'} ${p.nome} ${p.fem ? 'adversária' : 'adversário'} em ${casa}`;
  return `${p.nome} em ${casa}`;
}

export const corNome = (c: Color): string => (c === 'w' ? 'brancas' : 'pretas');
export const oposta = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Junta itens: "a", "a e b", "a, b e c". */
export function listar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

const SAN_PT: Record<string, string> = { K: 'R', Q: 'D', R: 'T', N: 'C', B: 'B' };

/** Notação portuguesa só para EXIBIÇÃO: N→C, R→T, Q→D, K→R, B fica; promoção =Q→=D etc.; roque igual. */
export function sanPt(san: string): string {
  return san.replace(/^[KQRNB]/, (c) => SAN_PT[c]).replace(/=([QRNB])/, (_, c: string) => `=${SAN_PT[c]}`);
}
