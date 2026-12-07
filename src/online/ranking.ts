/** Rankings (aba Rankings): cliente da API e regras puras de exibição. Só apelido, avatar de catálogo e título vêm do servidor. */
import { chamar } from './api';

export type Categoria = 'jogador' | 'online' | 'partidas' | 'moedas' | 'escola' | 'bots';
export type Periodo = 'semana' | 'geral';
export type Escopo = 'todos' | 'amigos';

export interface LinhaRank { pos: number; apelido: string; avatar?: string; titulo?: string; valor: number; eu?: boolean }
export interface VisaoRank {
  cat: Categoria;
  periodo: Periodo;
  total: number;
  top: LinhaRank[];
  perto: LinhaRank[];
  eu: { pos: number; valor: number; faltaParaSubir: number | null } | null;
  semana: string;
  voce: { aparece: boolean; escolha: boolean | null; maior13: boolean | null; ocultoAdm: boolean };
}

export const CATEGORIAS: { id: Categoria; nome: string; icone: string; dica: string }[] = [
  { id: 'jogador', nome: 'Melhor jogador', icone: 'crown', dica: 'Rating online. Na semana: quem mais subiu.' },
  { id: 'escola', nome: 'Escola', icone: 'graduation', dica: 'Lições (10), provas (15) e exercícios (1) aceitos pelo servidor.' },
  { id: 'bots', nome: 'Bots', icone: 'bot', dica: 'Vitórias contra o computador.' },
  { id: 'online', nome: '1v1', icone: 'swords', dica: 'Vitórias em partidas online.' },
  { id: 'partidas', nome: 'Partidas', icone: 'play', dica: 'Partidas terminadas (online e contra o computador).' },
  { id: 'moedas', nome: 'Moedas', icone: 'star-fill', dica: 'Moedas ganhas em missões e no baú. Compradas não contam.' },
];

const UNIDADE: Record<Categoria, [string, string]> = {
  jogador: ['ponto', 'pontos'], escola: ['ponto', 'pontos'], bots: ['vitória', 'vitórias'], online: ['vitória', 'vitórias'], partidas: ['partida', 'partidas'], moedas: ['moeda', 'moedas'],
};

/** "1.520 de rating", "+32 de rating", "3 vitórias"... */
export function rotuloValor(cat: Categoria, periodo: Periodo, v: number): string {
  if (cat === 'jogador') return periodo === 'geral' ? `${v.toLocaleString('pt-BR')} de rating` : `+${v.toLocaleString('pt-BR')} de rating`;
  const [um, varios] = UNIDADE[cat];
  return `${v.toLocaleString('pt-BR')} ${v === 1 ? um : varios}`;
}

/** Quase lá: frase curta do que falta para passar a próxima pessoa (null = já é o 1º ou fora do ranking). */
export function fraseQuaseLa(v: Pick<VisaoRank, 'cat' | 'periodo' | 'eu'>): string | null {
  if (!v.eu) return null;
  if (v.eu.faltaParaSubir === null) return v.eu.pos === 1 ? 'Você está em 1º lugar. Segura a ponta!' : null;
  const f = v.eu.faltaParaSubir;
  const o = v.cat === 'jogador' ? `${f} ponto${f === 1 ? '' : 's'} de rating` : rotuloValor(v.cat, 'geral', f);
  return `Faltam ${o} para você subir para o ${v.eu.pos - 1}º.`;
}

/** Dias até a virada da semana (segunda 00h em Brasília), a partir da segunda-feira da semana atual. */
export function diasParaVirar(semana: string, agora = Date.now()): number {
  const fim = Date.parse(`${semana}T03:00:00Z`) + 7 * 86_400_000;
  return Math.max(0, Math.ceil((fim - agora) / 86_400_000));
}

/** Tipos de evento enviados → categoria do ranking que mudou (null = nenhuma). */
export function categoriaDosTipos(tipos: readonly string[]): Categoria | null {
  if (tipos.includes('botv')) return 'bots';
  if (tipos.some((t) => t === 'licao' || t === 'prova' || t === 'exercicio')) return 'escola';
  if (tipos.includes('bot')) return 'partidas';
  return null;
}

/**
 * Mensagem do "quase lá" depois de pontuar (efeito de quase-acerto): subiu de posição, ou está perto de passar alguém.
 * `antes` = posição da última vez (null = primeira vez). Só fala quando vale a pena: subiu, entrou, ou falta pouco (até `perto`).
 */
export function mensagemQuaseLa(v: Pick<VisaoRank, 'cat' | 'periodo' | 'eu' | 'top' | 'perto'>, antes: number | null, perto = 30): string | null {
  if (!v.eu) return null;
  const nome = CATEGORIAS.find((c) => c.id === v.cat)?.nome ?? '';
  if (antes === null || v.eu.pos < antes) {
    const base = antes === null ? `Você entrou no ranking ${nome} da semana em ${v.eu.pos}º!` : `Você subiu para ${v.eu.pos}º no ranking ${nome} da semana!`;
    return v.eu.pos === 1 ? `${base} Ninguém na sua frente.` : base;
  }
  const f = v.eu.faltaParaSubir;
  if (f === null || f > perto) return null;
  const acima = [...v.top, ...v.perto].find((l) => l.pos === v.eu!.pos - 1 && !l.eu);
  const alvo = acima ? `passar ${acima.apelido}` : `subir para o ${v.eu.pos - 1}º`;
  return `${nome}: faltam ${rotuloValor(v.cat, 'geral', f).replace(/^1 (\w+)s?$/, '1 $1')} para ${alvo}.`;
}

export const ranking = {
  ver: (token: string, cat: Categoria, periodo: Periodo, escopo: Escopo) =>
    chamar<VisaoRank>('GET', `/online/ranking?cat=${cat}&periodo=${periodo}&escopo=${escopo}`, undefined, token),
  aparecer: (token: string, aparecer: boolean) => chamar<{ aparecer: boolean }>('POST', '/online/ranking/aparecer', { aparecer }, token),
};
