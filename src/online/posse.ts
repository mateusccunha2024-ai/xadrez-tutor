// Posse de itens da Loja (Fase M4). A verdade é o servidor (inventário da conta); aqui só guardamos uma cópia
// no aparelho para o app abrir já com o tema/tabuleiro certo e para funcionar offline. Sem conta: nada é possuído.
import { lerConta } from './api';
import { THEMES, getTheme, DEFAULT_THEME, type ThemeId } from '../ui/themes';

export const POSSE_KEY = 'xt.loja.posse';

/** `moedas` = saldo total; `gold` = parte ganha jogando (circula entre jogadores). O resto são Fragmentos (comprados na Play). */
export interface Posse { conta: string; moedas: number; gold: number; inventario: string[] }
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
    const moedas = Math.max(0, Math.floor(Number(p.moedas) || 0));
    // cópia antiga sem `gold`: até o servidor responder, conta tudo como Gold (era o caso da maioria das contas)
    const gold = p.gold === undefined ? moedas : Math.min(moedas, Math.max(0, Math.floor(Number(p.gold) || 0)));
    return { conta: contaId, moedas, gold, inventario: Array.isArray(p.inventario) ? p.inventario.filter((x): x is string => typeof x === 'string') : [] };
  } catch { return null; }
}
export function inventarioLocal(s?: R | null, contaId?: string | null): string[] { return lerPosse(s, contaId)?.inventario ?? []; }
export function saldoLocal(s?: R | null, contaId?: string | null): number | null { return lerPosse(s, contaId)?.moedas ?? null; }
/** Gold e Fragmentos guardados (null = sem conta). */
export function saldosLocais(s?: R | null, contaId?: string | null): { gold: number; fragmentos: number } | null {
  const p = lerPosse(s, contaId);
  return p ? { gold: p.gold, fragmentos: p.moedas - p.gold } : null;
}

/**
 * Gold depois de uma mudança de saldo que não veio com `moedasGanhas`: a Loja gasta primeiro os Fragmentos,
 * e o que entra sem dizer é Gold (prêmios do jogo). É só para a tela; a próxima leitura do servidor corrige.
 */
export function goldEstimado(antes: { moedas: number; gold: number }, moedas: number): number {
  const frag = antes.moedas - antes.gold;
  if (moedas >= antes.moedas) return Math.min(moedas, antes.gold + (moedas - antes.moedas));
  const novoFrag = Math.max(0, frag - (antes.moedas - moedas));
  return Math.max(0, moedas - novoFrag);
}

export function guardarPosse(p: { moedas?: number; moedasGanhas?: number; inventario?: string[] }, s: (R & W) | null = typeof localStorage === 'undefined' ? null : localStorage, contaId: string | null = lerConta(s as Storage | undefined)?.id ?? null, notificar = true): void {
  if (!contaId || !s) return;
  const atual = lerPosse(s, contaId);
  const moedas = Math.max(0, Math.floor(p.moedas ?? atual?.moedas ?? 0));
  const gold = typeof p.moedasGanhas === 'number' && Number.isFinite(p.moedasGanhas)
    ? Math.min(moedas, Math.max(0, Math.floor(p.moedasGanhas)))
    : atual ? goldEstimado(atual, moedas) : moedas;
  const novo: Posse = { conta: contaId, moedas, gold, inventario: p.inventario ?? atual?.inventario ?? [] };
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
