// Sino de notificações dentro do app: guarda no aparelho tudo que avisa a pessoa (mensagens, desafios, amizades,
// atualização, recompensas, liga, push e presentes do ADM).
export interface Notif { id: string; titulo: string; corpo: string; em: number; rota?: string; lida?: boolean }
const KEY = 'xt.sino';
export const EVENTO_SINO = 'xt:sino';
const MAX = 50;
const VISTOS = 'xt.sino.vistos';
/** Item cujo toque reabre a janela de atualização em vez de navegar. */
export const ID_ATUALIZACAO = 'atualizacao';
export const EVENTO_ATUALIZAR = 'xt:atualizar';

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
/**
 * Para avisos que o app reconfere o tempo todo: um item por `id`, que volta ao topo como novo quando `v` muda.
 * O mesmo `id`+`v` nunca reaparece, nem depois de "Limpar".
 */
export function registrar({ v = '', ...n }: Omit<Notif, 'em' | 'lida'> & { v?: string | number; em?: number }): void {
  const chave = `${n.id}@${v}`;
  let vistos: string[] = [];
  try { const x = JSON.parse(localStorage.getItem(VISTOS) || '[]'); if (Array.isArray(x)) vistos = x; } catch { /* sem storage */ }
  if (vistos.includes(chave)) return;
  try { localStorage.setItem(VISTOS, JSON.stringify([...vistos, chave].slice(-300))); } catch { /* cheio */ }
  salvar([{ ...n, em: n.em ?? Date.now(), lida: false }, ...lerSino().filter((x) => x.id !== n.id)].sort((a, b) => b.em - a.em));
}
export const naoLidas = (): number => lerSino().filter((n) => !n.lida).length;
export function marcarLidas(): void { salvar(lerSino().map((n) => ({ ...n, lida: true }))); }
export function limparSino(): void { salvar([]); }
