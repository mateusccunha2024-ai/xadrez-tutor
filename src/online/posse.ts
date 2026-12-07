// Posse de itens da Loja (Fase M4). A verdade é o servidor (inventário da conta); aqui só guardamos uma cópia
// no aparelho para o app abrir já com o tema/tabuleiro certo e para funcionar offline. Sem conta: nada é possuído.
import { lerConta } from './api';
import { THEMES, getTheme, DEFAULT_THEME, type ThemeId } from '../ui/themes';

export const POSSE_KEY = 'xt.loja.posse';

export interface Posse { conta: string; moedas: number; inventario: string[] }
type R = Pick<Storage, 'getItem'>;
type W = Pick<Storage, 'setItem'>;

const ouvintes = new Set<() => void>();
const avisar = () => { for (const f of [...ouvintes]) { try { f(); } catch { /* ouvinte com erro não derruba os outros */ } } };
export function escutarPosse(f: () => void): () => void { ouvintes.add(f); return () => { ouvintes.delete(f); }; }

/** Posse guardada da conta logada (null = sem conta, ou a cópia é de outra conta). */
export function lerPosse(s: R | null = typeof localStorage === 'undefined' ? null : localStorage, contaId: string | null = lerConta(s as Storage | undefined)?.id ?? null): Posse | null {
  if (!contaId) return null;
  try {
    const p = JSON.parse(s?.getItem(POSSE_KEY) ?? 'null') as Partial<Posse> | null;
    if (!p || p.conta !== contaId) return null;
    return { conta: contaId, moedas: Math.max(0, Number(p.moedas) || 0), inventario: Array.isArray(p.inventario) ? p.inventario.filter((x): x is string => typeof x === 'string') : [] };
  } catch { return null; }
}
export function inventarioLocal(s?: R | null, contaId?: string | null): string[] { return lerPosse(s, contaId)?.inventario ?? []; }
export function saldoLocal(s?: R | null, contaId?: string | null): number | null { return lerPosse(s, contaId)?.moedas ?? null; }

export function guardarPosse(p: { moedas?: number; inventario?: string[] }, s: (R & W) | null = typeof localStorage === 'undefined' ? null : localStorage, contaId: string | null = lerConta(s as Storage | undefined)?.id ?? null, notificar = true): void {
  if (!contaId || !s) return;
  const atual = lerPosse(s, contaId);
  const novo: Posse = { conta: contaId, moedas: p.moedas ?? atual?.moedas ?? 0, inventario: p.inventario ?? atual?.inventario ?? [] };
  try { s.setItem(POSSE_KEY, JSON.stringify(novo)); } catch { /* sem storage */ }
  if (notificar) avisar();
}

export const possui = (inventario: readonly string[], itemId: string): boolean => inventario.includes(itemId);

/** Tema liberado para usar: grátis, ou de loja já comprado. */
export function temaLiberado(id: string, inventario: readonly string[]): boolean {
  const t = THEMES.find((x) => x.id === id);
  return !!t && (t.acesso === 'gratis' || possui(inventario, `tema-${t.id}`));
}
/** Tema que realmente vale: o escolhido se estiver liberado; senão o padrão (nunca usa tema de loja sem ter comprado). */
export function temaEfetivo(id: string, inventario: readonly string[]): ThemeId {
  const t = getTheme(id);
  return temaLiberado(t.id, inventario) ? t.id : DEFAULT_THEME;
}
