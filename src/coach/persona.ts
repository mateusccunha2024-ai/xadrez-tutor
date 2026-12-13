import type { Color, PieceSymbol } from 'chess.js';

/** Nome do professor (mascote original). Troque aqui. */
export const COACH_NAME = 'Clever Hans';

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

/**
 * Tom de mordomo: calmo, gentil e confiante. Frases curtas (≤ 20 palavras), exemplos concretos, nunca humilha.
 * Roteiro fixo de cada lição: observar → perguntar → dica → resposta com o porquê → regra para levar → mini-checagem.
 */
export const ROTEIRO = ['observar', 'perguntar', 'dica', 'porque', 'regra', 'checagem'] as const;

export const FRASES = {
  saudacao: [
    `Seja bem-vindo. Sou o ${COACH_NAME}, seu professor. Vamos jogar com calma?`,
    `Muito prazer em revê-lo. ${COACH_NAME} às ordens. Pronto para aprender hoje?`,
    'Bem-vindo de volta. Um pouquinho de treino por dia faz toda a diferença.',
  ],
  otimo: ['Excelente. Era exatamente esse lance.', 'Muito bem. Você escolheu o melhor caminho.', 'Primoroso. Lance de mestre.'],
  bom: ['Bom lance. Siga assim, com calma.', 'Lance sólido. Continue desse jeito.', 'Gostei. Bem jogado.'],
  imprecisao: [
    'Uma pequena imprecisão. Nada grave, e dá para melhorar.',
    'Quase. Existia um lance um pouco melhor.',
    'Jogável, mas havia algo mais forte. Vamos ver.',
  ],
  erro: [
    'Esse lance deixou algo escapar. Vamos entender juntos, com calma.',
    'Aqui escapou um detalhe. Acontece com todo mundo.',
    'Um erro, sim, e ele ensina muito. Vamos ver o que mudou.',
  ],
  capivarada: [
    'Um momento difícil, e acontece com todos. Vamos olhar juntos.',
    'Essa doeu, mas faz parte. Respire, e olhe comigo.',
    'Capivarada, como dizemos aqui. Calma, vamos desfazer o nó.',
  ],
  acerto: ['Isso mesmo. Bom olho.', 'Acertou. Você está pegando o jeito.', 'Exato. Raciocínio certeiro.'],
  quase: ['Quase. Vou dar uma dica.', 'Sem problema, errar faz parte. Veja esta dica.', 'Calma, vamos por partes. Uma dica.'],
  revela: ['Permita-me mostrar a resposta.', 'Sem problema. Veja o que acontecia.', 'Vamos ver juntos, passo a passo.'],
  fechamento: ['Vamos ao próximo?', 'Seguimos. Você está evoluindo.', 'Muito bem. Podemos continuar?'],
  aula: ['Hoje a aula é curtinha e boa.', 'Separei uma aula de uns dez minutos.', 'A aula do dia está pronta. Vamos?'],
  observar: ['Vamos olhar a posição com calma.', 'Primeiro, observe o tabuleiro.', 'Antes de tudo, olhe as peças.'],
  regraIntro: ['Para levar:', 'Guarde esta regra:', 'Regra de bolso:'],
  checagemIntro: ['Mini-checagem:', 'Para fixar:', 'Teste rápido:'],
} as const;

/** Tema da explicação: define o porquê, a regra e a mini-checagem. */
export type Tema = 'mate' | 'pendurada' | 'garfo' | 'cravada' | 'captura' | 'generico';

/** Regra geral curta para o aluno levar para a vida. */
export const REGRAS: Record<Tema, string> = {
  mate: 'Antes de qualquer lance, procure xeques e mates. Eles vêm primeiro.',
  pendurada: 'Antes de mover, procure peças suas que ninguém protege.',
  garfo: 'Um cavalo ataca duas peças de uma vez. Procure garfos a cada lance.',
  cravada: 'Peça cravada não pode sair do lugar. Ataque-a mais uma vez.',
  captura: 'Peça solta é presente. Confira se ela está protegida e capture.',
  generico: 'Antes de jogar, pergunte: o que meu adversário quer fazer agora?',
};

/** Por que a regra vale: a consequência concreta. */
export const PORQUES: Record<Tema, string> = {
  mate: 'O mate termina a partida na hora, e nada vale mais que isso.',
  pendurada: 'Peça sem proteção é capturada de graça, e isso custa caro.',
  garfo: 'No garfo, o adversário só salva uma das peças, e você leva a outra.',
  cravada: 'Se ela sair, uma peça mais valiosa fica exposta.',
  captura: 'Material de graça costuma decidir a partida.',
  generico: 'Ele deixa sua posição melhor do que o lance jogado deixou.',
};

/** Mini-checagem: pergunta que o aluno responde sozinho no próximo lance. */
export const CHECAGENS: Record<Tema, string> = {
  mate: 'Na próxima posição, existe algum xeque que vença a partida?',
  pendurada: 'Olhe suas peças agora. Alguma está atacada e sem proteção?',
  garfo: 'Existe um lance que ataque duas peças ao mesmo tempo?',
  cravada: 'Alguma peça do adversário está presa na frente do rei dele?',
  captura: 'Alguma peça do adversário está solta, sem ninguém para protegê-la?',
  generico: 'Antes de mover, o que o adversário ameaça neste momento?',
};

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
/** Notação na tela: letras em português ou, se a pessoa escolher, figuras das peças. */
export function sanTela(san: string, figuras: boolean): string {
  if (!figuras) return sanPt(san);
  const F: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
  return san.replace(/^[KQRNB]/, (c) => F[c]).replace(/=([QRNB])/, (_, c: string) => `=${F[c]}`);
}

export function sanPt(san: string): string {
  return san.replace(/^[KQRNB]/, (c) => SAN_PT[c]).replace(/=([QRNB])/, (_, c: string) => `=${SAN_PT[c]}`);
}
