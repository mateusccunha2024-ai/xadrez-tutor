// Temas visuais das conversas (cor dos balões e fundo). Guardados neste aparelho, por conversa.

export interface TemaChat { id: string; nome: string; grad: string; fundo: string }

export const TEMAS_CHAT: TemaChat[] = [
  // padrão: as cores do app (verde Metchess), com texto branco legível nos balões
  { id: 'metchess', nome: 'Metchess', grad: 'linear-gradient(135deg, #2f9a46 0%, #1f7a35 100%)', fundo: 'radial-gradient(circle at 20% 10%, color-mix(in srgb, var(--accent) 7%, transparent) 0 30%, transparent 31%), radial-gradient(circle at 85% 70%, color-mix(in srgb, var(--accent) 5%, transparent) 0 25%, transparent 26%)' },
  { id: 'por-do-sol', nome: 'Pôr do sol', grad: 'linear-gradient(135deg, #7c3aed 0%, #db2777 55%, #f97316 100%)', fundo: 'transparent' },
  { id: 'oceano', nome: 'Oceano', grad: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 60%, #4f46e5 100%)', fundo: 'linear-gradient(180deg, rgba(14,165,233,.10), rgba(37,99,235,.04))' },
  { id: 'floresta', nome: 'Floresta', grad: 'linear-gradient(135deg, #16a34a 0%, #15803d 60%, #065f46 100%)', fundo: 'linear-gradient(180deg, rgba(22,163,74,.10), rgba(6,95,70,.05))' },
  { id: 'aurora', nome: 'Aurora', grad: 'linear-gradient(135deg, #22d3ee 0%, #a78bfa 50%, #34d399 100%)', fundo: 'radial-gradient(120% 60% at 50% 0%, rgba(167,139,250,.16), transparent 70%)' },
  { id: 'lava', nome: 'Lava', grad: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 60%, #b91c1c 100%)', fundo: 'linear-gradient(180deg, rgba(239,68,68,.10), rgba(245,158,11,.04))' },
  { id: 'lavanda', nome: 'Lavanda', grad: 'linear-gradient(135deg, #c084fc 0%, #a855f7 55%, #7e22ce 100%)', fundo: 'linear-gradient(180deg, rgba(192,132,252,.12), rgba(126,34,206,.05))' },
  { id: 'menta', nome: 'Menta', grad: 'linear-gradient(135deg, #5eead4 0%, #14b8a6 60%, #0f766e 100%)', fundo: 'linear-gradient(180deg, rgba(94,234,212,.10), rgba(15,118,110,.04))' },
  { id: 'algodao', nome: 'Algodão-doce', grad: 'linear-gradient(135deg, #f9a8d4 0%, #c4b5fd 55%, #93c5fd 100%)', fundo: 'linear-gradient(180deg, rgba(249,168,212,.12), rgba(147,197,253,.06))' },
  { id: 'noite', nome: 'Noite estrelada', grad: 'linear-gradient(135deg, #1e3a8a 0%, #312e81 60%, #4c1d95 100%)', fundo: 'radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,.5), transparent), radial-gradient(1px 1px at 70% 60%, rgba(255,255,255,.4), transparent), radial-gradient(1px 1px at 40% 80%, rgba(255,255,255,.35), transparent), linear-gradient(180deg, #0b1026, #151a3a)' },
  { id: 'madeira', nome: 'Tabuleiro', grad: 'linear-gradient(135deg, #b58863 0%, #8b5a2b 100%)', fundo: 'repeating-conic-gradient(rgba(240,217,181,.06) 0 25%, rgba(181,136,99,.06) 0 50%) 0 0 / 48px 48px' },
  { id: 'grafite', nome: 'Grafite', grad: 'linear-gradient(135deg, #6b7280 0%, #374151 100%)', fundo: 'radial-gradient(circle at 20% 10%, color-mix(in srgb, var(--accent) 7%, transparent) 0 30%, transparent 31%), radial-gradient(circle at 85% 70%, color-mix(in srgb, var(--accent) 5%, transparent) 0 25%, transparent 26%)' },
  { id: 'limao', nome: 'Limão', grad: 'linear-gradient(135deg, #bef264 0%, #65a30d 100%)', fundo: 'linear-gradient(180deg, rgba(190,242,100,.08), transparent)' },
  { id: 'cereja', nome: 'Cereja', grad: 'linear-gradient(135deg, #fb7185 0%, #e11d48 60%, #9f1239 100%)', fundo: 'linear-gradient(180deg, rgba(251,113,133,.10), rgba(159,18,57,.04))' },
  { id: 'ouro', nome: 'Ouro', grad: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)', fundo: 'linear-gradient(180deg, rgba(253,230,138,.08), rgba(180,83,9,.04))' },
];

const CHAVE = 'xt.chat.temas';
type Armaz = Pick<Storage, 'getItem' | 'setItem'>;

export function temaDe(id: string | undefined): TemaChat {
  return TEMAS_CHAT.find((t) => t.id === id) ?? TEMAS_CHAT[0];
}
export function lerTemaChat(convId: string, s: Armaz = localStorage): TemaChat {
  try { return temaDe((JSON.parse(s.getItem(CHAVE) ?? '{}') as Record<string, string>)[convId]); } catch { return TEMAS_CHAT[0]; }
}
export function salvarTemaChat(convId: string, temaId: string, s: Armaz = localStorage): void {
  try {
    const m = JSON.parse(s.getItem(CHAVE) ?? '{}') as Record<string, string>;
    if (temaId === TEMAS_CHAT[0].id) delete m[convId]; else m[convId] = temaDe(temaId).id;
    s.setItem(CHAVE, JSON.stringify(m));
  } catch { /* sem armazenamento */ }
}
