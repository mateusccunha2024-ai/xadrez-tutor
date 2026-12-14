// Os 4 ratings da conta (um por ritmo), com cópia local para aparecer na hora e sem rede.
import { POOLS, type MeResp, type PoolRating, type Previsao } from './protocol';

export const RATING_INICIAL = 100;
/** Glicko: com RD acima disto o rating é provisório (aparece com "?"). Igual ao servidor (glicko.ts). */
export const RD_PROVISORIO = 110;
const CHAVE = 'xt.online.ratings';

export const INFO_POOL: Record<PoolRating, { nome: string; icone: string; tempo: string }> = {
  bullet: { nome: 'Bullet', icone: 'bolt', tempo: 'até 2 min' },
  blitz: { nome: 'Blitz', icone: 'flame', tempo: '3 a 5 min' },
  rapida: { nome: 'Rápida', icone: 'clock', tempo: '10 a 30 min' },
  diaria: { nome: 'Diária', icone: 'calendar', tempo: 'dias por lance' },
};

export interface ItemRating {
  pool: PoolRating; rating: number; partidas: number;
  /** É o maior dos 4 ritmos agora. */
  melhor: boolean;
  /** Rating provisório (RD alto: poucas partidas ou muito tempo sem jogar). */
  provisorio?: boolean;
  /** Maior rating já tido neste ritmo. */
  recorde?: number;
  /** Rating depois de cada partida (as últimas), para o gráfico. */
  serie?: number[];
}
export interface MeusRatings { apelido: string; itens: ItemRating[]; melhor: ItemRating; partidas: number }

/** Monta o resumo a partir de /online/me. O "melhor" é o maior entre os ritmos já jogados (sem partidas: o maior). */
export function resumoRatings(m: Pick<MeResp, 'apelido' | 'rating' | 'ratings' | 'partidasPool' | 'rds' | 'melhores' | 'series'>): MeusRatings {
  const itens: ItemRating[] = POOLS.map((pool) => ({
    pool,
    rating: m.ratings?.[pool] ?? (pool === 'blitz' ? m.rating : RATING_INICIAL),
    partidas: m.partidasPool?.[pool] ?? 0,
    melhor: false,
    // servidor antigo (sem `rds`): provisório enquanto não houver partida no ritmo
    provisorio: m.rds ? (m.rds[pool] ?? 350) > RD_PROVISORIO : !(m.partidasPool?.[pool]),
    recorde: m.melhores?.[pool],
    serie: m.series?.[pool],
  }));
  const jogados = itens.filter((i) => i.partidas > 0);
  const melhor = (jogados.length ? jogados : itens).reduce((a, b) => (b.rating > a.rating ? b : a));
  melhor.melhor = true;
  return { apelido: m.apelido, itens, melhor, partidas: itens.reduce((n, i) => n + i.partidas, 0) };
}

export function lerRatings(apelido: string, s: Pick<Storage, 'getItem'> = localStorage): MeusRatings | null {
  try {
    const r = JSON.parse(s.getItem(CHAVE) || 'null') as MeusRatings | null;
    return r && r.apelido === apelido && Array.isArray(r.itens) ? r : null;
  } catch { return null; }
}
export function salvarRatings(r: MeusRatings, s: Pick<Storage, 'setItem'> = localStorage): void {
  try { s.setItem(CHAVE, JSON.stringify(r)); } catch { /* sem storage */ }
}

const sinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');
/** "Vitória +8 · Empate 0 · Derrota −7". */
export function textoPrevisao(p: Previsao): string {
  return `Vitória ${sinal(p.vitoria)} · Empate ${sinal(p.empate)} · Derrota ${sinal(p.derrota)}`;
}
/** Rating com "?" quando provisório (como no Chess.com/Lichess). */
export function rotuloRating(i: Pick<ItemRating, 'rating' | 'provisorio'>): string {
  return `${i.rating}${i.provisorio ? '?' : ''}`;
}
