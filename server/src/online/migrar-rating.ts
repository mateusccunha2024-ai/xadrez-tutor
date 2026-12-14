/** Um rating por ritmo (bullet/blitz/rapida/diaria), começando em 100. */
import type { ContaRec } from './conta';
import { INICIAL, rdComTempo } from './glicko';
import { poolDoRitmo, POOLS, type PoolRating } from './protocol';

/** Rating do ritmo. Com `agora`, o RD já vem aumentado pelo tempo sem jogar nesse ritmo (Glicko, passo 1). */
export function ratingDoPool(c: Pick<ContaRec, 'pools'>, pool: PoolRating, agora?: number): { rating: number; rd: number; vol: number } {
  const p = c.pools?.[pool] ?? INICIAL;
  const em = c.pools?.[pool]?.em;
  const rd = agora != null && em != null ? rdComTempo(p.rd, agora - em) : p.rd;
  return { rating: p.rating, rd, vol: p.vol };
}

/**
 * Migra a conta antiga (um rating só, que valia para todos os ritmos ainda sem registro). Idempotente.
 * - ritmos já registrados em `pools` ficam como estão;
 * - rating antigo conquistado sem nenhum `pools`: vai para o ritmo mais jogado, se o histórico cobre todas as partidas; senão, Blitz;
 * - com `pools`, mas sem Blitz: o rating antigo é o da Blitz;
 * - quem nunca mexeu no rating (1500 / rd 350) começa em 100.
 * `rating/rd/vol` passam a ser sempre o espelho da Blitz (APKs antigos).
 */
export function migrarRating(c: ContaRec): ContaRec {
  if (c.ratingV) return c;
  c.ratingV = 1;
  c.ratingAntigo = { rating: c.rating, rd: c.rd, vol: c.vol };
  const intocado = c.rating === 1500 && c.rd >= 350;
  if (!intocado && !c.pools?.blitz) {
    const jogos: Partial<Record<PoolRating, number>> = {};
    for (const h of c.historico ?? []) {
      if (!h.valendo) continue;
      const p = poolDoRitmo(h.ritmo);
      jogos[p] = (jogos[p] ?? 0) + 1;
    }
    let destino: PoolRating = 'blitz';
    if (!c.pools && c.partidas <= (c.historico?.length ?? 0)) {
      for (const p of POOLS) if ((jogos[p] ?? 0) > (jogos[destino] ?? 0)) destino = p;
    }
    c.pools = { ...c.pools, [destino]: { ...c.ratingAntigo, partidas: jogos[destino] ?? 0 } };
  }
  const blitz = ratingDoPool(c, 'blitz');
  c.rating = blitz.rating;
  c.rd = blitz.rd;
  c.vol = blitz.vol;
  return c;
}
