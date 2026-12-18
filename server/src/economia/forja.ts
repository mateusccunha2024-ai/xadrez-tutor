/**
 * Forja: 3 cópias livres de um mesmo item viram 1 item da raridade de cima (PURO, sem `await`).
 * O item novo é sorteado entre os da raridade de cima que a conta ainda não tem; se já tem todos, vira uma cópia extra.
 * Tudo ou nada: se o item novo não couber (coleção ou cópias cheias), nada muda.
 */
import type { EcoCampos, Falha } from './carteira';
import { darCopia, temItem, tirarCopias } from './copias';
import { vendiveisDe } from './mercado';
import { RARIDADES_SKIN, SKINS, skinPorId, type RaridadeSkin } from './skins';

/** Quantas cópias do mesmo item a forja pede. */
export const COPIAS_FORJA = 3;

export const raridadeAcima = (r: RaridadeSkin): RaridadeSkin | null => RARIDADES_SKIN[RARIDADES_SKIN.indexOf(r) + 1] ?? null;

export interface Forjado { de: string; item: string; raridade: RaridadeSkin; novo: boolean }

/** Cópias do item que podem ir para a forja agora (livres, fora da espera de compra recente). */
export const forjaveisDe = (c: EcoCampos, id: string, now: number) => vendiveisDe(c, id, now);

export function forjarItem(c: EcoCampos, itemId: string, rnd: () => number, now: number): ({ ok: true } & Forjado) | Falha {
  const s = skinPorId(itemId);
  if (!s) return { ok: false, codigo: 'item_inexistente', status: 404 };
  const acima = raridadeAcima(s.r);
  if (!acima) return { ok: false, codigo: 'raridade_maxima', status: 409 };
  if (forjaveisDe(c, itemId, now) < COPIAS_FORJA) return { ok: false, codigo: 'copias_insuficientes', status: 409 };
  const opcoes = SKINS.filter((x) => x.r === acima);
  const faltam = opcoes.filter((x) => !temItem(c, x.id));
  const lista = faltam.length ? faltam : opcoes;
  const novo = lista[Math.min(lista.length - 1, Math.floor(rnd() * lista.length))];
  const antes = { inventario: c.inventario, copias: c.copias };
  const t = tirarCopias(c, itemId, COPIAS_FORJA);
  if (!t.ok) return t;
  const ganhouNovo = !temItem(c, novo.id);
  const d = darCopia(c, novo.id);
  if (!d.ok) {
    c.inventario = antes.inventario;
    if (antes.copias) c.copias = antes.copias; else delete c.copias;
    return d;
  }
  return { ok: true, de: itemId, item: novo.id, raridade: acima, novo: ganhouNovo };
}
