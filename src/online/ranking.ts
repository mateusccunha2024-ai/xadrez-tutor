/** Rankings (aba Rankings): cliente da API e regras puras de exibição. Vêm do servidor apelido, avatar (foto de quem tem 13+) e título. */
import { chamar } from './api';

export type Categoria = 'jogador' | 'online' | 'partidas' | 'moedas' | 'escola' | 'bots';
export type Periodo = 'semana' | 'geral';
export type Escopo = 'todos' | 'amigos';

export interface LinhaRank { pos: number; apelido: string; avatar?: string; id?: string; titulo?: string; valor: number; eu?: boolean }
export interface VisaoRank {
  cat: Categoria;
  periodo: Periodo;
  total: number;
  top: LinhaRank[];
  perto: LinhaRank[];
  eu: { pos: number; valor: number; faltaParaSubir: number | null } | null;
  semana: string;
  voce: { aparece: boolean; escolha: boolean | null; maior13: boolean | null; ocultoAdm: boolean; parabens?: string[] };
}

export const CATEGORIAS: { id: Categoria; nome: string; icone: string; dica: string }[] = [
  { id: 'jogador', nome: 'Melhor jogador', icone: 'crown', dica: 'Rating online. Na semana: quem mais subiu.' },
  { id: 'escola', nome: 'Escola', icone: 'graduation', dica: 'Lições (10), lição sem erro (+5), provas (15), puzzles certos (2) e exercícios (1) aceitos pelo servidor.' },
  { id: 'bots', nome: 'Bots', icone: 'bot', dica: 'Vitórias contra o computador.' },
  { id: 'online', nome: '1v1', icone: 'swords', dica: 'Vitórias em partidas online.' },
  { id: 'partidas', nome: 'Partidas', icone: 'play', dica: 'Partidas terminadas (online e contra o computador).' },
  { id: 'moedas', nome: 'Gold', icone: 'star-fill', dica: 'Gold ganho em missões e no baú. Fragmentos comprados não contam.' },
];

const UNIDADE: Record<Categoria, [string, string]> = {
  jogador: ['ponto', 'pontos'], escola: ['ponto', 'pontos'], bots: ['vitória', 'vitórias'], online: ['vitória', 'vitórias'], partidas: ['partida', 'partidas'], moedas: ['Gold', 'Gold'],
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
export const temBonusDoDia = (tipos: readonly string[]): boolean => tipos.includes('sequencia');

export function categoriaDosTipos(tipos: readonly string[]): Categoria | null {
  if (tipos.includes('botv')) return 'bots';
  if (tipos.some((t) => t === 'licao' || t === 'prova' || t === 'exercicio' || t === 'puzzle' || t === 'perfeita')) return 'escola';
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

export type Movimento = 'subiu' | 'caiu' | 'ficou' | 'escudo';
export interface LinhaLiga { pos: number; apelido: string; avatar?: string; id?: string; titulo?: string; valor: number; eu?: boolean }
export interface Liga {
  voltou?: boolean; div: number; nome: string; melhor: string; escudos: number; semana: string; sobem: number; descem: number;
  ultimo: { semana: string; pos: number; total: number; mov: Movimento; de: number; para: number; pontos: number; bau: boolean; bauPego?: boolean } | null;
  grupo: { linhas: LinhaLiga[]; total: number; pos: number | null; valor: number; faltaSubir: number; zonaQueda: number | null } | null;
}
export const DIVISOES = ['Peão', 'Cavalo', 'Bispo', 'Torre', 'Dama', 'Rei'];

/** Zona da pessoa no grupo: subida (top N), queda (últimos, quando há queda) ou meio. */
export function zonaLiga(l: Pick<Liga, 'sobem' | 'grupo'>): 'subida' | 'queda' | 'meio' | null {
  const g = l.grupo;
  if (!g || g.pos === null) return null;
  if (g.pos <= l.sobem) return 'subida';
  if (g.zonaQueda !== null && g.pos > g.zonaQueda) return 'queda';
  return 'meio';
}

/** Frase da liga (fluxo: um alvo claro e próximo). Nunca culpa; na queda, mostra a saída. */
export function fraseLiga(l: Liga): string {
  const g = l.grupo;
  if (!g) return `Liga ${l.nome}: faça uma lição ou uma partida para entrar num grupo desta semana.`;
  const z = zonaLiga(l);
  if (z === 'subida') return l.div === DIVISOES.length - 1 ? `Você está no topo da liga ${l.nome}. Segure o lugar até domingo!` : `Zona de subida! Se a semana acabasse agora, você iria para a liga ${DIVISOES[l.div + 1]}.`;
  const alvo = `Faltam ${g.faltaSubir} ponto${g.faltaSubir === 1 ? '' : 's'} para a zona de subida (${l.sobem} primeiros)`;
  if (z === 'queda') return l.escudos > 0 ? `${alvo}. Seu escudo segura uma queda, se precisar.` : `${alvo}. Uma lição vale 10 pontos e tira você da zona de queda.`;
  return `${alvo}. Uma lição vale 10.`;
}

/** Texto do resultado da semana passada (comemoração ou consolo gentil). */
export function textoResultado(u: NonNullable<Liga['ultimo']>): { titulo: string; texto: string } {
  const de = DIVISOES[u.de], para = DIVISOES[u.para];
  if (u.mov === 'subiu') return { titulo: `Você subiu para a liga ${para}!`, texto: `Terminou a semana em ${u.pos}º de ${u.total} na liga ${de}.` };
  if (u.mov === 'escudo') return { titulo: 'Seu escudo te segurou!', texto: `Você terminou em ${u.pos}º e continuaria caindo, mas o escudo te manteve na liga ${de}.` };
  if (u.mov === 'caiu') return { titulo: `Nova semana na liga ${para}`, texto: `Você terminou em ${u.pos}º na liga ${de}. Uma boa semana te devolve para lá.` };
  return { titulo: `Você segue na liga ${de}`, texto: `Terminou a semana em ${u.pos}º de ${u.total}.` };
}

/** Rival da semana: quem está logo à sua frente no grupo (alvo concreto e alcançável). */
export function rivalDaLiga(l: Pick<Liga, 'grupo'>): { apelido: string; diferenca: number } | null {
  const g = l.grupo;
  if (!g || g.pos === null || g.pos <= 1) return null;
  const eu = g.linhas.find((x) => x.eu);
  const acima = [...g.linhas].reverse().find((x) => !x.eu && x.valor > (eu?.valor ?? g.valor));
  return acima ? { apelido: acima.apelido, diferenca: acima.valor - (eu?.valor ?? g.valor) } : null;
}

/** Horas até a liga fechar (segunda 00h de Brasília = 03h UTC). */
export function horasParaFechar(semana: string, agora = Date.now()): number {
  return Math.max(0, Math.ceil((Date.parse(`${semana}T03:00:00Z`) + 7 * 86_400_000 - agora) / 3_600_000));
}

/** Urgência só no fim (domingo): "Faltam 5 h para a liga fechar". Antes disso, null. */
export function avisoFechamento(semana: string, agora = Date.now()): string | null {
  const h = horasParaFechar(semana, agora);
  return h > 0 && h <= 24 ? `Faltam ${h} h para a liga fechar.` : null;
}

/** Texto para compartilhar (prova social para fora do app). Só apelido e posição. */
export function textoCompartilhar(l: Liga): string | null {
  const g = l.grupo;
  if (!g || g.pos === null) return null;
  return `Estou em ${g.pos}º na liga ${l.nome} do Metchess esta semana, com ${g.valor} pontos. Bora estudar xadrez comigo?`;
}

/** Recorde semanal de pontos de liga (progresso constante): devolve o novo recorde quando passa o anterior. */
export function novoRecorde(atual: number, recorde: number): number | null {
  return atual > recorde && recorde > 0 ? atual : null;
}

/** Progresso até a zona de subida (0–1): progresso visível. Já na zona = 1. */
export function progressoSubida(l: Pick<Liga, 'grupo' | 'sobem'>): number {
  const g = l.grupo;
  if (!g || g.pos === null) return 0;
  if (g.pos <= l.sobem || g.faltaSubir <= 0) return 1;
  const alvo = g.valor + g.faltaSubir;
  return Math.max(0, Math.min(1, g.valor / alvo));
}

/** Meta concreta da semana (fluxo): quantas lições levam à zona de subida. */
export function metaDaSemana(l: Pick<Liga, 'grupo' | 'sobem'>): string | null {
  const g = l.grupo;
  if (!g || g.pos === null || g.pos <= l.sobem || g.faltaSubir <= 0) return null;
  const n = Math.ceil(g.faltaSubir / 10);
  return `Meta: ${n} ${n === 1 ? 'lição' : 'lições'} (ou ${Math.ceil(g.faltaSubir / 5)} vitória${Math.ceil(g.faltaSubir / 5) === 1 ? '' : 's'}) e você entra na zona de subida.`;
}

/** Algo para ver na liga? (resultado novo ou baú por abrir) → bolinha na aba Ranking. */
export function ligaTemNovidade(l: Pick<Liga, 'ultimo'>, vistoSemana: string | null): boolean {
  const u = l.ultimo;
  return !!u && ((u.bau && !u.bauPego) || vistoSemana !== u.semana);
}

/** "Ana e Beto te deram parabéns" (reciprocidade). */
export function textoParabens(de: readonly string[]): string | null {
  const u = [...new Set(de)];
  if (!u.length) return null;
  const nomes = u.length <= 2 ? u.join(' e ') : `${u.slice(0, 2).join(', ')} e mais ${u.length - 2}`;
  return `${nomes} ${u.length === 1 ? 'te deu' : 'te deram'} parabéns esta semana!`;
}

/** Quantas posições subiu desde a última visita (positivo = subiu). null = sem comparação. */
export function variacaoPosicao(antes: number | undefined, agora: number | undefined): number | null {
  if (!antes || !agora) return null;
  return antes - agora;
}

/** Selo de status: top 1%, 5%, 10% ou 25% (só com 20+ pessoas no ranking). */
export function seloTop(pos: number, total: number): string | null {
  if (total < 20) return null;
  const f = pos / total;
  for (const p of [1, 5, 10, 25]) if (f <= p / 100) return `Top ${p}%`;
  return null;
}

/** Quem te passou desde a última vez (aversão à perda, com o caminho de volta). */
export function quemTePassou(antes: { pos: number; rival?: string } | null, agora: { pos: number | null; rival: { apelido: string; diferenca: number } | null }): string | null {
  if (!antes || agora.pos === null || agora.pos <= antes.pos || !agora.rival) return null;
  return `${agora.rival.apelido} te passou! Faltam ${agora.rival.diferenca + 1} ponto${agora.rival.diferenca === 0 ? '' : 's'} para recuperar o lugar.`;
}

const MARCOS = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
/** Próximo marco histórico (progresso constante): "faltam 120 para 1.000 pontos". */
export function proximoMarco(valor: number): { marco: number; falta: number } | null {
  const m = MARCOS.find((x) => x > valor);
  return m ? { marco: m, falta: m - valor } : null;
}

/** Texto para compartilhar o resultado da semana (só divisão e posição). */
export function textoResultadoCompartilhar(u: NonNullable<Liga['ultimo']>): string {
  return u.mov === 'subiu' ? `Subi para a liga ${DIVISOES[u.para]} no Metchess! Terminei em ${u.pos}º. Bora estudar xadrez comigo?` : `Terminei a semana em ${u.pos}º na liga ${DIVISOES[u.de]} do Metchess. Bora estudar xadrez comigo?`;
}

/** Bolinha de urgência: só no último dia, se você está na zona de queda e não tem escudo. */
export function urgenciaQueda(l: Liga, agora = Date.now()): boolean {
  return zonaLiga(l) === 'queda' && l.escudos === 0 && avisoFechamento(l.semana, agora) !== null;
}

export const ranking = {
  ver: (token: string, cat: Categoria, periodo: Periodo, escopo: Escopo) =>
    chamar<VisaoRank>('GET', `/online/ranking?cat=${cat}&periodo=${periodo}&escopo=${escopo}`, undefined, token),
  parabens: (token: string, apelido: string) => chamar<{ ok: true }>('POST', '/online/ranking/parabens', { apelido }, token),
  liga: (token: string) => chamar<Liga>('GET', '/online/ranking/liga', undefined, token),
  bauLiga: (token: string) => chamar<{ moedas: number; saldo: number | null; pos: number }>('POST', '/online/ranking/liga/bau', {}, token),
  aparecer: (token: string, aparecer: boolean) => chamar<{ aparecer: boolean }>('POST', '/online/ranking/aparecer', { aparecer }, token),
};
