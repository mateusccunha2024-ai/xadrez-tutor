/**
 * Leilão com lances (PURO): regras de valor mínimo, prorrogação e o que cada jogador vê de um lote.
 * O DO `Mercado` guarda os lotes; o Gold de cada lance fica guardado na conta de quem deu o lance até alguém
 * cobrir (volta) ou o leilão acabar (vai para o vendedor, menos a taxa). O item fica guardado desde o começo.
 */
import { liquidoDe } from './mercado';
import type { RaridadeSkin } from './skins';

/** Quanto tempo um leilão fica aberto. */
export const DURACAO_LOTE_MS = 24 * 3_600_000;
/** Lance nos últimos minutos empurra o fim: ninguém ganha por dar lance no último segundo. */
export const PRORROGA_MS = 5 * 60_000;
/** Leilões abertos ao mesmo tempo por vendedor. */
export const MAX_LOTES_VENDEDOR = 3;

/** Quanto um lance precisa subir em cima do atual: 5%, pelo menos 1 Gold. */
export const incremento = (valor: number) => Math.max(1, Math.ceil(valor * 0.05));
/** Menor lance aceito agora. */
export const minimoLance = (inicial: number, topo?: number) => (topo === undefined ? inicial : topo + incremento(topo));
/** Fim depois de um lance dado em `now`. */
export const novoFim = (fim: number, now: number) => (fim - now < PRORROGA_MS ? now + PRORROGA_MS : fim);

export type EstadoLote = 'pendente' | 'ativo' | 'encerrado' | 'sem_lances' | 'cancelado';
export interface LanceRec { n: number; quem: string; apelido: string; valor: number; em: number; reembolsado?: boolean }
export interface Lote {
  id: string;
  vendedor: string;
  apelido: string;
  itemId: string;
  raridade: RaridadeSkin;
  /** Lance inicial escolhido pelo vendedor. */
  inicial: number;
  taxaPct: number;
  esperaH: number;
  criado: number;
  fim: number;
  estado: EstadoLote;
  /** Lances aceitos, em ordem; o último é o que está ganhando. */
  lances: LanceRec[];
  /** Contador de tentativas (cada uma tem seu id de passo na conta de quem deu o lance). */
  seq: number;
  /** Lance a caminho da conta (trava outros lances até terminar). */
  trava?: { n: number; quem: string; apelido: string; valor: number; em: number };
  fimEm?: number;
  pagoVendedor?: boolean;
  entregue?: boolean;
  devolvido?: boolean;
}

export type SituacaoLance = 'ganhando' | 'coberto' | 'venceu' | 'perdeu';
export interface LotePublico {
  id: string; apelido: string; itemId: string; raridade: RaridadeSkin; inicial: number;
  /** Maior lance (null = ninguém deu lance ainda). */
  lance: number | null; minimo: number; qtdLances: number; fim: number; estado: EstadoLote;
  /** Só para quem já deu lance neste leilão. */
  situacao?: SituacaoLance; meuLance?: number;
  /** Só para o vendedor: o que ele recebe pelo lance atual. */
  liquido?: number;
}

export const topoDe = (l: Lote): LanceRec | undefined => l.lances[l.lances.length - 1];

/** O que `eu` vê de um lote. */
export function visaoLote(l: Lote, eu: string): LotePublico {
  const topo = topoDe(l);
  const v: LotePublico = {
    id: l.id, apelido: l.apelido, itemId: l.itemId, raridade: l.raridade, inicial: l.inicial,
    lance: topo?.valor ?? null, minimo: minimoLance(l.inicial, topo?.valor), qtdLances: l.lances.length, fim: l.fim, estado: l.estado,
  };
  const meus = l.lances.filter((x) => x.quem === eu);
  if (meus.length) {
    const ganhando = topo?.quem === eu;
    const acabou = l.estado !== 'ativo' && l.estado !== 'pendente';
    v.situacao = acabou ? (ganhando && l.estado === 'encerrado' ? 'venceu' : 'perdeu') : ganhando ? 'ganhando' : 'coberto';
    v.meuLance = meus[meus.length - 1].valor;
  }
  if (l.vendedor === eu && topo) v.liquido = liquidoDe(topo.valor, l.taxaPct);
  return v;
}

/** O lote acabou de vez: dinheiro e item já foram para onde deviam. */
export function loteTerminou(l: Lote): boolean {
  const reembolsos = l.lances.every((x, i) => x.reembolsado || (l.estado === 'encerrado' && i === l.lances.length - 1));
  if (l.estado === 'encerrado') return !!l.pagoVendedor && !!l.entregue && reembolsos;
  if (l.estado === 'sem_lances' || l.estado === 'cancelado') return !!l.devolvido && reembolsos;
  return false;
}
