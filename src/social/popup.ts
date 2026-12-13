// Popup de mensagem nova: lógica pura (prévia, agrupamento) e o cache de avatares dos amigos.
import type { Mensagem } from './protocol';
import { resumoMsg } from './state';

export interface Popup {
  conversa: string; quem: string; grupo?: string; previa: string; total: number;
  /** id de quem mandou a última (para a foto). */
  de: string;
}

export const previaPopup = (m: Mensagem): string => (m.tipo === 'imagem' && !m.apagada ? 'Foto' : resumoMsg(m));

/** Mensagens seguidas da mesma conversa somam no mesmo popup; outra conversa toma o lugar. */
export const juntarPopup = (atual: Popup | null, novo: Popup): Popup =>
  atual && atual.conversa === novo.conversa ? { ...novo, total: atual.total + novo.total } : novo;

export function tituloPopup(p: Popup): string {
  if (p.total > 1) return `${p.total} mensagens de ${p.grupo ?? p.quem}`;
  return p.grupo ? `${p.quem} em ${p.grupo}` : p.quem;
}

// A consulta leve de amigos não traz o avatar: guarda o que a lista completa (tela Amigos) já trouxe,
// para o popup mostrar a foto sem pedir nada a mais ao servidor.
const KEY = 'xt.social.avatares';
export function guardarAvatares(amigos: { id: string; avatar?: string }[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(amigos.filter((a) => a.avatar).map((a) => [a.id, a.avatar]))));
  } catch { /* sem storage */ }
}
export function avatarDe(id: string): string | undefined {
  try { const v = (JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>)[id]; return typeof v === 'string' ? v : undefined; } catch { return undefined; }
}
