/**
 * Vitrine da rodada: 6 ofertas de itens da coleção que trocam às 00h e às 12h (Brasília), iguais para todo mundo.
 * Preço fixo e visível, sem sorteio na compra: o "sorteio" é só da seleção da rodada, determinístico pela data.
 * Também o desmanche (item da coleção vira moedas ganhas). Tudo PURO: o DO `Conta` chama e grava de uma vez.
 */
import { moedasGanhas } from './baus';
import { creditar, debitar, MAX_INVENTARIO, pagasDe, saldoDe, type EcoCampos, type Falha } from './carteira';
import { hash32 } from './catalogo';
import { MAX_COPIAS_ITEM, tirarCopias } from './copias';
import { MOEDAS_REPETIDO, SKINS, skinPorId, type RaridadeSkin, type Skin } from './skins';


/** Moedas que o desmanche paga por raridade (o mesmo valor de um repetido no baú). */
export const MOEDAS_DESMANCHE: Record<RaridadeSkin, number> = MOEDAS_REPETIDO;

const BR_OFFSET_MS = 3 * 3600_000;
export const RODADA_MS = 12 * 3600_000;
export const VAGAS = 6;
/** Itens presos à conta: não desmancham e (fases seguintes) não vão para troca nem mercado. */
export const MAX_VINCULADOS = MAX_INVENTARIO;

export interface Rodada { n: number; inicio: number; fim: number }
/** Rodada de 12 h que contém `now`: começa às 00h ou às 12h de Brasília. */
export function rodadaDe(now: number): Rodada {
  const n = Math.floor((now - BR_OFFSET_MS) / RODADA_MS);
  const inicio = n * RODADA_MS + BR_OFFSET_MS;
  return { n, inicio, fim: inicio + RODADA_MS };
}

export interface Oferta { vaga: number; itemId: string; raridade: RaridadeSkin; preco: number; presente: boolean }

/**
 * Raridade de cada vaga a partir de um número em [0, 1000).
 * Vaga 0: presente (comum, grátis). 1 a 3: comum ou raro. 4: destaque (épico ou mítico). 5: especial (chance de lendário).
 */
export function raridadeDaVaga(vaga: number, x: number): RaridadeSkin {
  if (vaga === 0) return 'comum';
  if (vaga <= 3) return x < 650 ? 'comum' : 'raro';
  if (vaga === 4) return x < 750 ? 'epico' : 'mitico';
  return x < 80 ? 'lendario' : x < 380 ? 'mitico' : 'epico';
}

/** As 6 ofertas da rodada `n` (mesma rodada = mesmas ofertas para todo mundo; nenhum item repete na rodada). */
export function ofertasDaRodada(n: number, precos: Record<RaridadeSkin, number>, catalogo: readonly Skin[] = SKINS): Oferta[] {
  const usados = new Set<string>();
  const ofertas: Oferta[] = [];
  for (let vaga = 0; vaga < VAGAS; vaga++) {
    const raridade = raridadeDaVaga(vaga, hash32(`vitrine|${n}|${vaga}|r`) % 1000);
    // o item de menor hash entre os da raridade (uma passada só, sem ordenar a lista)
    let s: Skin | undefined;
    let menor = Infinity;
    for (const x of catalogo) {
      if (x.r !== raridade || usados.has(x.id)) continue;
      const h = hash32(`vitrine|${n}|${vaga}|${x.id}`);
      if (h < menor || (h === menor && s && x.id < s.id)) { menor = h; s = x; }
    }
    if (!s) continue;
    usados.add(s.id);
    const presente = vaga === 0;
    ofertas.push({ vaga, itemId: s.id, raridade, preco: presente ? 0 : precos[raridade], presente });
  }
  return ofertas;
}

/** Oferta relâmpago: 1 item com desconto que troca a cada hora cheia (igual para todo mundo). */
export const RELAMPAGO_MS = 3600_000;
export const DESCONTO_RELAMPAGO_PCT = 40;
/** Vaga da oferta relâmpago na compra (as da rodada vão de 0 a VAGAS-1). */
export const VAGA_RELAMPAGO = 100;

export interface OfertaRelampago extends Oferta { precoCheio: number; inicio: number; fim: number }

/** Raridade da oferta relâmpago a partir de um número em [0, 1000): épico, mítico e, às vezes, lendário. */
export function raridadeRelampago(x: number): RaridadeSkin {
  return x < 600 ? 'epico' : x < 920 ? 'mitico' : 'lendario';
}

/**
 * A oferta relâmpago da hora que contém `now`. Nunca repete um item que está na vitrine da rodada.
 * Preço = preço da vitrine para a raridade com 40% de desconto (arredondado, nunca abaixo de 1).
 */
export function ofertaRelampago(now: number, precos: Record<RaridadeSkin, number>, catalogo: readonly Skin[] = SKINS): OfertaRelampago | null {
  const h = Math.floor(now / RELAMPAGO_MS);
  const inicio = h * RELAMPAGO_MS;
  const naRodada = new Set(ofertasDaRodada(rodadaDe(now).n, precos, catalogo).map((o) => o.itemId));
  const raridade = raridadeRelampago(hash32(`relampago|${h}|r`) % 1000);
  let s: Skin | undefined;
  let menor = Infinity;
  for (const x of catalogo) {
    if (x.r !== raridade || naRodada.has(x.id)) continue;
    const v = hash32(`relampago|${h}|${x.id}`);
    if (v < menor || (v === menor && s && x.id < s.id)) { menor = v; s = x; }
  }
  if (!s) return null;
  const precoCheio = precos[raridade];
  const preco = Math.max(1, Math.round(precoCheio * (100 - DESCONTO_RELAMPAGO_PCT) / 100));
  return { vaga: VAGA_RELAMPAGO, itemId: s.id, raridade, preco, presente: false, precoCheio, inicio, fim: inicio + RELAMPAGO_MS };
}

export const vinculadosDe = (c: EcoCampos) => c.vinculados ?? [];

/** Compra uma oferta da vitrine: debita e entrega numa operação só. Pago com moedas compradas (ou presente) = item preso à conta. */
export function comprarOferta(c: EcoCampos, o: Pick<Oferta, 'itemId' | 'preco' | 'presente'>, now: number):
  { ok: true; saldo: number; preso: boolean } | Falha {
  if (!Number.isInteger(o.preco) || o.preco < 0) return { ok: false, codigo: 'corpo_invalido', status: 400 };
  const inv = c.inventario ?? [];
  if (inv.includes(o.itemId)) return { ok: false, codigo: 'ja_tem', status: 409 };
  if (inv.length >= MAX_INVENTARIO) return { ok: false, codigo: 'inventario_cheio', status: 409 };
  let usouPagas = false;
  if (o.preco > 0) {
    const antes = pagasDe(c);
    const d = debitar(c, o.preco, `vitrine:${o.itemId}`, now);
    if (!d.ok) return d;
    usouPagas = pagasDe(c) < antes;
  }
  c.inventario = [...inv, o.itemId];
  const preso = usouPagas || o.presente;
  if (preso) c.vinculados = [...vinculadosDe(c).filter((x) => x !== o.itemId), o.itemId].slice(-MAX_VINCULADOS);
  return { ok: true, saldo: saldoDe(c), preso };
}

/**
 * Desmancha `qtd` cópias de um item da coleção: viram moedas ganhas (valor da raridade por cópia).
 * Saem primeiro as cópias extras; a do inventário só sai se não estiver presa. Tudo ou nada.
 */
export function desmancharItem(c: EcoCampos, itemId: string, now: number, qtd = 1):
  { ok: true; saldo: number; moedas: number; moedasGanhas: number; qtd: number } | Falha {
  const s = skinPorId(itemId);
  if (!s) return { ok: false, codigo: 'item_inexistente', status: 404 };
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_COPIAS_ITEM + 1) return { ok: false, codigo: 'quantia_invalida', status: 400 };
  const moedas = MOEDAS_DESMANCHE[s.r] * qtd;
  const antes = { inventario: c.inventario, copias: c.copias };
  const t = tirarCopias(c, itemId, qtd);
  if (!t.ok) return t;
  const r = creditar(c, moedas, `desmanche:${itemId}`, now);
  if (!r.ok) { c.inventario = antes.inventario; c.copias = antes.copias; if (!c.copias) delete c.copias; return r; }
  return { ok: true, saldo: r.saldo, moedas, moedasGanhas: moedasGanhas(c), qtd };
}
