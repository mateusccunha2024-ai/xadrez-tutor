// Sino de notificações dentro do app: guarda tudo que chega (push e presentes do ADM) no aparelho.
export interface Notif { id: string; titulo: string; corpo: string; em: number; rota?: string; lida?: boolean }
const KEY = 'xt.sino';
export const EVENTO_SINO = 'xt:sino';
const MAX = 50;

export function lerSino(): Notif[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function salvar(l: Notif[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); } catch { /* sem storage */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_SINO));
}
/** Adiciona (sem repetir o mesmo id). */
export function anotar(n: Omit<Notif, 'em' | 'lida'> & { em?: number }): void {
  const l = lerSino();
  if (l.some((x) => x.id === n.id)) return;
  salvar([{ ...n, em: n.em ?? Date.now(), lida: false }, ...l]);
}
export const naoLidas = (): number => lerSino().filter((n) => !n.lida).length;
export function marcarLidas(): void { salvar(lerSino().map((n) => ({ ...n, lida: true }))); }
export function limparSino(): void { salvar([]); }
