/**
 * Coleções com bônus: juntar itens de uma coleção histórica dá prêmios em 3 marcos.
 * Os dois primeiros dão Gold; completar a coleção dá Gold e a Moldura de Mestre (exclusiva, presa à conta).
 * PURO: o DO `Conta` chama e grava de uma vez. Cada marco sai uma vez só, na ordem.
 */
import { COLECOES } from './historia';
import { creditar, MAX_INVENTARIO, saldoDe, type EcoCampos, type Falha } from './carteira';
import { exclusivoDe, SKINS } from './skins';
import { vinculadosDe } from './vitrine';

export interface Marco { qtd: number; gold: number; exclusivo: boolean }

/** Itens de cada coleção histórica (sem os exclusivos). */
export const itensDaColecao = (col: string) => SKINS.filter((s) => s.col === col).map((s) => s.id);

/** Os 3 marcos de uma coleção: 40% e 70% dos itens dão Gold; 100% dá Gold e a moldura exclusiva. */
export function marcosDe(col: string): Marco[] {
  const total = itensDaColecao(col).length;
  if (!total) return [];
  return [
    { qtd: Math.ceil(total * 0.4), gold: 150, exclusivo: false },
    { qtd: Math.ceil(total * 0.7), gold: 400, exclusivo: false },
    { qtd: total, gold: 1000, exclusivo: true },
  ];
}

export const ehColecao = (col: unknown): col is string => typeof col === 'string' && COLECOES.some((c) => c.id === col);
/** Quantos itens da coleção a conta tem (cópias extras não contam). */
export const progressoDe = (c: EcoCampos, col: string) => { const inv = new Set(c.inventario ?? []); return itensDaColecao(col).filter((id) => inv.has(id)).length; };
/** Quantos marcos de cada coleção já foram resgatados. */
export const conjuntosDe = (c: EcoCampos & { conjuntos?: Record<string, number> }) => c.conjuntos ?? {};

export function resgatarMarco(c: EcoCampos & { conjuntos?: Record<string, number> }, col: string, marco: number, now: number):
  { ok: true; gold: number; item: string | null; saldo: number; conjuntos: Record<string, number> } | Falha {
  if (!ehColecao(col) || !Number.isInteger(marco) || marco < 0) return { ok: false, codigo: 'corpo_invalido', status: 400 };
  const marcos = marcosDe(col);
  const feitos = conjuntosDe(c)[col] ?? 0;
  if (marco < feitos) return { ok: false, codigo: 'ja_resgatado', status: 409 };
  if (marco !== feitos || marco >= marcos.length) return { ok: false, codigo: 'marco_fora_de_ordem', status: 409 };
  const m = marcos[marco];
  if (progressoDe(c, col) < m.qtd) return { ok: false, codigo: 'colecao_incompleta', status: 409 };
  const item = m.exclusivo ? exclusivoDe(col) : null;
  const inv = c.inventario ?? [];
  if (item && !inv.includes(item) && inv.length >= MAX_INVENTARIO) return { ok: false, codigo: 'inventario_cheio', status: 409 };
  const r = creditar(c, m.gold, `colecao:${col}:${marco}`, now);
  if (!r.ok) return r;
  if (item && !inv.includes(item)) {
    c.inventario = [...inv, item];
    c.vinculados = [...vinculadosDe(c).filter((x) => x !== item), item];
  }
  c.conjuntos = { ...conjuntosDe(c), [col]: marco + 1 };
  return { ok: true, gold: m.gold, item, saldo: saldoDe(c), conjuntos: c.conjuntos };
}
