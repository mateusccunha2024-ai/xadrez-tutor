/**
 * Rankings (aba "Rankings" do app): regras PURAS de pontuação e ordenação.
 * Só entra o que o servidor já validou: partidas online (fim de partida no servidor), eventos com teto diário
 * (/eco/progresso) e moedas ganhas por missão/baú (compras e ajustes do ADM NÃO contam).
 * Todo mundo aparece. A entrada pública tem apelido, avatar (foto só de quem tem 13+) e título. Sem idade ou e-mail.
 */
import type { PoolRating } from '../online/protocol';

export const CATEGORIAS = ['jogador', 'online', 'partidas', 'moedas', 'escola', 'bots', 'presenca'] as const;
/** Bônus de presença: o primeiro ponto de cada dia vale +1 dia de presença (5 pontos de liga). Loop de hábito diário. */
export const BONUS_PRESENCA = 5;
export type Categoria = (typeof CATEGORIAS)[number];
export const PERIODOS = ['semana', 'geral'] as const;
export type Periodo = (typeof PERIODOS)[number];

/** Pontos por evento validado. Escola: lição e prova valem mais que um exercício solto. */
export const PESO_ESCOLA: Record<string, number> = { licao: 10, prova: 15, exercicio: 1, puzzle: 2, perfeita: 5 };
/** Mínimo de partidas valendo rating num ritmo para entrar no ranking "Melhor jogador". */
export const MIN_PARTIDAS_RATING = 5;

export interface RankRec {
  /** Segunda-feira (AAAA-MM-DD, Brasília) da semana a que `s` se refere. */
  semana: string;
  s: Partial<Record<Categoria, number>>;
  g: Partial<Record<Categoria, number>>;
  /** Dias (AAAA-MM-DD) desta semana em que pontuou (escudo de liga). */
  dias?: string[];
}

/** Soma pontos numa categoria (semana + geral). Virou a semana: zera a parte semanal. */
export function pontuar(r: RankRec | undefined, cat: Categoria, n: number, semana: string, dia?: string): RankRec {
  const out: RankRec = r && r.semana === semana ? { semana, s: { ...r.s }, g: { ...r.g }, ...(r.dias ? { dias: [...r.dias] } : {}) } : { semana, s: {}, g: { ...(r?.g ?? {}) } };
  if (!Number.isFinite(n) || n === 0) return out;
  if (dia && n > 0 && cat !== 'moedas' && cat !== 'jogador' && !(out.dias ?? []).includes(dia)) {
    out.dias = [...(out.dias ?? []), dia].slice(-7);
    out.s.presenca = (out.s.presenca ?? 0) + 1;
    out.g.presenca = (out.g.presenca ?? 0) + 1;
  }
  out.s[cat] = (out.s[cat] ?? 0) + n;
  if (cat !== 'jogador') out.g[cat] = Math.max(0, (out.g[cat] ?? 0) + n); // "jogador" geral é o rating, não soma
  return out;
}

/** Melhor rating entre os ritmos com partidas suficientes (null = ainda não entra). */
export function melhorRating(pools: Partial<Record<PoolRating, { rating: number; partidas: number }>> | undefined): number | null {
  let m: number | null = null;
  for (const p of Object.values(pools ?? {})) if (p && p.partidas >= MIN_PARTIDAS_RATING && (m === null || p.rating > m)) m = p.rating;
  return m === null ? null : Math.round(m);
}

/** Avatar no ranking: os de catálogo ('p:...') sempre; a foto ('f:...') só quando `comFoto` (13+). */
export const avatarPublico = (a: string | undefined, comFoto = false): string | undefined => (a && (a.startsWith('p:') || (comFoto && a.startsWith('f:'))) ? a : undefined);
/** Id da conta só quando o avatar é foto (o app busca a foto em GET /online/avatar/:id). */
export const idDaFoto = (e: { id: string; avatar?: string }): { id?: string } => (e.avatar?.startsWith('f:') ? { id: e.id } : {});

export interface Entrada {
  id: string;
  apelido: string;
  avatar?: string;
  titulo?: string;
  semana: string;
  s: Partial<Record<Categoria, number>>;
  g: Partial<Record<Categoria, number>>;
  /** Quantos dias desta semana pontuou. */
  dias?: number;
}

/** Valor de uma entrada numa categoria/período; 0 ou menos = não aparece. Semana antiga conta como zerada. */
export function valorDe(e: Entrada, cat: Categoria, periodo: Periodo, semanaAtual: string): number {
  if (periodo === 'semana') return e.semana === semanaAtual ? e.s[cat] ?? 0 : 0;
  return e.g[cat] ?? 0;
}

export interface Linha { pos: number; apelido: string; avatar?: string; titulo?: string; valor: number; eu?: boolean; id?: string }

/** Ordena (maior primeiro; empate: apelido) e numera. Empate de valor = mesma posição. */
export function ordenar(entradas: Entrada[], cat: Categoria, periodo: Periodo, semanaAtual: string): { e: Entrada; valor: number; pos: number }[] {
  const l = entradas.map((e) => ({ e, valor: valorDe(e, cat, periodo, semanaAtual) })).filter((x) => x.valor > 0);
  l.sort((a, b) => b.valor - a.valor || a.e.apelido.localeCompare(b.e.apelido));
  let pos = 0;
  return l.map((x, i) => {
    if (i === 0 || x.valor !== l[i - 1].valor) pos = i + 1;
    return { ...x, pos };
  });
}

export interface Visao {
  cat: Categoria;
  periodo: Periodo;
  total: number;
  top: Linha[];
  /** Sua vizinhança (5 acima, 5 abaixo) quando você não está no top. */
  perto: Linha[];
  eu: { pos: number; valor: number; faltaParaSubir: number | null } | null;
}

const linha = (x: { e: Entrada; valor: number; pos: number }, euId: string | null): Linha => ({
  pos: x.pos, apelido: x.e.apelido, ...(x.e.avatar ? { avatar: x.e.avatar } : {}), ...idDaFoto(x.e), ...(x.e.titulo ? { titulo: x.e.titulo } : {}), valor: x.valor, ...(x.e.id === euId ? { eu: true } : {}),
});

/** O que a tela mostra: top N, a sua posição com 5 acima/abaixo e quanto falta para passar o próximo. */
export function visao(entradas: Entrada[], cat: Categoria, periodo: Periodo, semanaAtual: string, euId: string | null, topN = 10): Visao {
  const l = ordenar(entradas, cat, periodo, semanaAtual);
  const top = l.slice(0, topN).map((x) => linha(x, euId));
  const i = euId ? l.findIndex((x) => x.e.id === euId) : -1;
  let perto: Linha[] = [];
  let eu: Visao['eu'] = null;
  if (i >= 0) {
    const acima = l.slice(0, i).reverse().find((x) => x.valor > l[i].valor);
    eu = { pos: l[i].pos, valor: l[i].valor, faltaParaSubir: acima ? acima.valor - l[i].valor + 1 : null };
    if (i >= topN) perto = l.slice(Math.max(topN, i - 5), i + 6).map((x) => linha(x, euId));
  }
  return { cat, periodo, total: l.length, top, perto, eu };
}
