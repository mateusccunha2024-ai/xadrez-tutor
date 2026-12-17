/**
 * Cópias de itens da coleção e itens presos à conta (PURO, sem `await`).
 *
 * Formato (aditivo, sem migração destrutiva):
 * - `inventario`: ids que a conta tem (1 cópia cada), como antes, então o app e as contas antigas seguem funcionando;
 * - `copias`: cópias EXTRAS por id (além da que está no inventário). Conta antiga = nenhuma extra, nada se perde;
 * - `vinculados`: ids cuja cópia do inventário está presa à conta (presente, compra com moedas da Play, item dado pelo ADM).
 *   Cópias extras vêm de baú e nunca são presas.
 */
import { MAX_INVENTARIO, type EcoCampos, type Falha } from './carteira';

/** Teto duro de cópias extras de um mesmo item (o ADM escolhe um valor até aqui). */
export const MAX_COPIAS_ITEM = 99;
/** Teto de cópias extras somando todos os itens (o mesmo do inventário; número fixo para não depender da ordem dos imports). */
export const MAX_COPIAS_TOTAL = 500;

export interface CopiasDef { ativa: boolean; maxPorItem: number }

const falha = (codigo: string, status = 409): Falha => ({ ok: false, codigo, status });

export const copiasDe = (c: EcoCampos): Record<string, number> => c.copias ?? {};
export const extrasDe = (c: EcoCampos, id: string): number => {
  const n = c.copias?.[id];
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0;
};
export const temItem = (c: EcoCampos, id: string) => (c.inventario ?? []).includes(id);
export const presoDe = (c: EcoCampos, id: string) => temItem(c, id) && (c.vinculados ?? []).includes(id);
/** Quantas cópias a conta tem do item (inventário + extras). */
export const totalDe = (c: EcoCampos, id: string) => (temItem(c, id) ? 1 : 0) + extrasDe(c, id);
/** Cópias que podem sair da conta (desmanchar; no futuro, mercado e troca): todas menos a presa. */
export const livresDe = (c: EcoCampos, id: string) => totalDe(c, id) - (presoDe(c, id) ? 1 : 0);
const somaExtras = (c: EcoCampos) => Object.values(copiasDe(c)).reduce((t, n) => t + (Number.isInteger(n) && n > 0 ? n : 0), 0);

function gravarExtras(c: EcoCampos, id: string, n: number) {
  const m = { ...copiasDe(c) };
  if (n > 0) m[id] = n;
  else delete m[id];
  if (Object.keys(m).length) c.copias = m;
  else delete c.copias;
}

/** Repara valores estranhos (não inteiros, negativos, extras de item que a conta não tem). Devolve true se mudou. */
export function repararCopias(c: EcoCampos): boolean {
  if (!c.copias) return false;
  const antes = JSON.stringify(c.copias);
  const m: Record<string, number> = {};
  for (const [id, n] of Object.entries(c.copias)) {
    if (typeof n === 'number' && Number.isFinite(n) && n >= 1 && temItem(c, id)) m[id] = Math.min(MAX_COPIAS_ITEM, Math.floor(n));
  }
  if (Object.keys(m).length) c.copias = m;
  else delete c.copias;
  return JSON.stringify(c.copias) !== antes;
}

/** Guarda uma cópia extra de um item que a conta já tem (repetido de baú). false = não coube (o chamador paga em moedas). */
export function guardarCopia(c: EcoCampos, id: string, maxPorItem: number): boolean {
  if (!temItem(c, id)) return false;
  const teto = Math.min(MAX_COPIAS_ITEM, Math.max(0, Math.floor(maxPorItem)));
  const n = extrasDe(c, id);
  if (n >= teto || somaExtras(c) >= MAX_COPIAS_TOTAL) return false;
  gravarExtras(c, id, n + 1);
  return true;
}

/** Entrega uma cópia livre (base para o mercado e as trocas): primeira cópia vai ao inventário, as outras viram extras. */
export function darCopia(c: EcoCampos, id: string, maxPorItem = MAX_COPIAS_ITEM): { ok: true } | Falha {
  if (!temItem(c, id)) {
    if ((c.inventario ?? []).length >= MAX_INVENTARIO) return falha('inventario_cheio');
    c.inventario = [...(c.inventario ?? []), id];
    return { ok: true };
  }
  return guardarCopia(c, id, maxPorItem) ? { ok: true } : falha('copias_cheias');
}

/**
 * Tira `qtd` cópias livres do item: primeiro as extras, por último a do inventário (se não estiver presa).
 * Tudo ou nada: se não houver cópias livres suficientes, nada muda.
 */
export function tirarCopias(c: EcoCampos, id: string, qtd: number): { ok: true } | Falha {
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_COPIAS_ITEM + 1) return falha('quantia_invalida', 400);
  if (totalDe(c, id) === 0) return falha('nao_tem');
  if (livresDe(c, id) < qtd) return falha(presoDe(c, id) ? 'item_preso' : 'nao_tem');
  const extras = extrasDe(c, id);
  const daExtra = Math.min(extras, qtd);
  gravarExtras(c, id, extras - daExtra);
  if (qtd > daExtra) c.inventario = (c.inventario ?? []).filter((x) => x !== id);
  return { ok: true };
}

/** Limpa extras e trava de um item que saiu do inventário por fora (ex.: o ADM tirou). */
export function esquecerItem(c: EcoCampos, id: string) {
  gravarExtras(c, id, 0);
  if (c.vinculados?.includes(id)) c.vinculados = c.vinculados.filter((x) => x !== id);
  if (c.vinculados && !c.vinculados.length) delete c.vinculados;
}

/** Prende a cópia do inventário à conta (item dado pelo ADM, presente, compra com moedas da Play). */
export function prenderItem(c: EcoCampos, id: string) {
  if (!temItem(c, id)) return;
  c.vinculados = [...(c.vinculados ?? []).filter((x) => x !== id), id].slice(-MAX_INVENTARIO);
}

/** Lê a configuração que o Worker manda no corpo; qualquer coisa estranha = desligado (comportamento antigo, moedas). */
export function copiasDoCorpo(v: unknown): CopiasDef {
  const o = v as Partial<CopiasDef> | null;
  if (!o || typeof o !== 'object' || o.ativa !== true || typeof o.maxPorItem !== 'number' || !Number.isInteger(o.maxPorItem)) return { ativa: false, maxPorItem: 0 };
  return { ativa: true, maxPorItem: Math.min(MAX_COPIAS_ITEM, Math.max(0, o.maxPorItem)) };
}
