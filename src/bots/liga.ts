// Liga de Bots: 100 adversários em sequência, do "acabei de aprender o cavalo" ao "impossível".
// Lógica pura: tudo é gerado por uma curva de força (rating, skill, profundidade, distração).
import type { Estilo, Personalidade, Pesos } from './personalities';

const NOMES = [
  'Tito', 'Bia', 'Juca', 'Lulu', 'Pepe', 'Nina', 'Dudu', 'Mel', 'Caco', 'Zazá',
  'Teco', 'Lola', 'Bento', 'Fifi', 'Gugu', 'Malu', 'Nando', 'Pipa', 'Rafa', 'Sol',
  'Tuca', 'Vivi', 'Zeca', 'Ana', 'Beto', 'Cora', 'Davi', 'Edu', 'Flora', 'Gil',
  'Hugo', 'Iara', 'Joca', 'Kika', 'Léo', 'Mara', 'Noah', 'Olga', 'Paco', 'Quim',
  'Rosa', 'Saulo', 'Tina', 'Ugo', 'Vera Lúcia', 'Wado', 'Xande', 'Yara', 'Zuca', 'Alba',
  'Bruno', 'Clara', 'Dante', 'Elisa', 'Fábio', 'Gaia', 'Heitor', 'Irene', 'Jonas', 'Lara',
  'Murilo', 'Nara', 'Otto', 'Paula', 'Renan', 'Sara', 'Téo', 'Úrsula', 'Valter', 'Wanda',
  'Ximena', 'Yuri', 'Zélia', 'Artur', 'Bárbara', 'Caio', 'Dalila', 'Enzo', 'Fernanda', 'Gael',
  'Helena', 'Igor', 'Júlia', 'Kauã', 'Lívia', 'Matias', 'Nuno', 'Olívia', 'Pietro', 'Raquel',
  'Sérgio', 'Talita', 'Ulisses', 'Valentina', 'Wagner', 'Xavier', 'Yolanda', 'Zoltan', 'Mestre Sombra', 'Bobby Mega Blaster',
];

/** 10 faixas de 10 bots: nome da faixa, ícone e descrição. */
export const FAIXAS = [
  { nome: 'Primeiros passos', icone: '♙', desc: 'Acabei de aprender o movimento do cavalo. Qualquer um vence.' },
  { nome: 'Aprendiz', icone: '♟', desc: 'Já sei mexer todas as peças, mas esqueço que elas podem ser capturadas.' },
  { nome: 'Curioso', icone: '♘', desc: 'Conheço o roque e às vezes vejo um garfo.' },
  { nome: 'Clube da escola', icone: '♞', desc: 'Jogo no recreio e ganho dos amigos.' },
  { nome: 'Torneio local', icone: '♗', desc: 'Sei aberturas básicas e não entrego peças à toa.' },
  { nome: 'Competidor', icone: '♝', desc: 'Calculo táticas de 2 lances e defendo bem.' },
  { nome: 'Forte', icone: '♖', desc: 'Planos de meio-jogo e finais técnicos.' },
  { nome: 'Mestre', icone: '♜', desc: 'Precisão de mestre: um erro seu e acabou.' },
  { nome: 'Grande Mestre', icone: '♛', desc: 'Joga quase sempre o melhor lance.' },
  { nome: 'Lenda', icone: '♚', desc: 'Força máxima do motor. Praticamente impossível de vencer.' },
] as const;

const ESTILOS: Estilo[] = ['distraido', 'agressivo', 'defensivo', 'tatico', 'posicional', 'classico'];
const PESOS: Record<Estilo, Pesos> = {
  distraido: { captura: 30, xeque: 20, troca: 0, seguranca: 0, peao: 10 },
  defensivo: { captura: 10, xeque: 0, troca: 60, seguranca: 50, peao: 0 },
  agressivo: { captura: 60, xeque: 70, troca: 0, seguranca: -20, peao: 0 },
  posicional: { captura: 0, xeque: -10, troca: 15, seguranca: 30, peao: 30 },
  tatico: { captura: 45, xeque: 55, troca: 0, seguranca: 0, peao: 0 },
  classico: { captura: 5, xeque: 0, troca: 10, seguranca: 10, peao: 5 },
};
const NOME_ESTILO: Record<Estilo, string> = { distraido: 'distraído', defensivo: 'defensivo', agressivo: 'agressivo', posicional: 'posicional', tatico: 'tático', classico: 'clássico' };

export const TOTAL_LIGA = 100;
export const idLiga = (n: number): string => `liga-${String(n).padStart(3, '0')}`;
export const numeroLiga = (id: string): number | null => { const m = /^liga-(\d{3})$/.exec(id); return m ? Number(m[1]) : null; };

function gerar(n: number): Personalidade {
  const t = (n - 1) / (TOTAL_LIGA - 1); // 0 → 1
  const faixa = FAIXAS[Math.floor((n - 1) / 10)];
  const estilo = n === TOTAL_LIGA ? 'classico' : ESTILOS[(n - 1) % ESTILOS.length];
  const rating = Math.round((100 + t * 3100) / 10) * 10;
  return {
    id: idLiga(n),
    nome: NOMES[n - 1],
    avatar: faixa.icone,
    rating,
    estilo,
    descricao: `${faixa.desc} Estilo ${NOME_ESTILO[estilo]}.`,
    pesos: PESOS[estilo],
    multiPv: t < 0.9 ? 4 - Math.floor(t * 3) : 1,
    tolerancia: Math.round(450 * (1 - t) ** 2),
    distracao: Math.round(0.6 * (1 - t) ** 3 * 100) / 100,
    skill: Math.round(20 * t),
    depth: 1 + Math.round(19 * t),
    movetimeMs: Math.round(100 + 2900 * t * t),
  };
}

export const BOTS_LIGA: readonly Personalidade[] = Array.from({ length: TOTAL_LIGA }, (_, i) => gerar(i + 1));

/** Números dos bots já vencidos, a partir das chaves de adversário vencidas (`bot-liga-NNN`). */
export function vencidosLiga(chavesVencidas: readonly string[]): Set<number> {
  const s = new Set<number>();
  for (const k of chavesVencidas) { const n = k.startsWith('bot-') ? numeroLiga(k.slice(4)) : null; if (n) s.add(n); }
  return s;
}
/** Próximo bot liberado: o primeiro ainda não vencido (os anteriores a ele estão todos liberados). */
export function liberadoAte(vencidos: Set<number>): number {
  let n = 1;
  while (n < TOTAL_LIGA && vencidos.has(n)) n++;
  return Math.max(n, ...[...vencidos].map((v) => Math.min(TOTAL_LIGA, v + 1)), 1);
}

/** Primeiro bot liberado a partir do histórico de partidas (vitórias antigas contam: desbloqueio retroativo). */
export function ligaLiberada(games: readonly { result: number; opponentKey?: string }[]): number {
  return liberadoAte(vencidosLiga(games.filter((g) => g.result === 1 && g.opponentKey).map((g) => g.opponentKey!)));
}

/** Se a chave é de um bot da Liga que não é o último, o número do bot seguinte; senão null. */
export function proximoDaLiga(chave: string | undefined): number | null {
  const n = chave?.startsWith('bot-') ? numeroLiga(chave.slice(4)) : null;
  return n && n < TOTAL_LIGA ? n + 1 : null;
}
