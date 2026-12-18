// Site no computador (tela larga com mouse): menu lateral, colunas e atalhos. Celular e APK não entram aqui.
import { useEffect, useState } from 'preact/hooks';

// `any-*`: notebook com tela de toque pode declarar o toque como ponteiro principal, mas tem mouse ou touchpad.
export const PC_MQ = '(min-width: 1024px) and (any-hover: hover) and (any-pointer: fine)';

/** Tablet (ou tela larga de toque): menu lateral recolhido. A altura mínima deixa de fora o celular deitado. */
export const TABLET_MQ = '(min-width: 768px) and (min-height: 600px)';

export const usePC = (): boolean => useMidia(PC_MQ);
export const useTabletLargo = (): boolean => useMidia(TABLET_MQ);

function useMidia(q: string): boolean {
  const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q) : null);
  const [pc, setPc] = useState(() => !!mq()?.matches);
  useEffect(() => {
    const m = mq();
    if (!m?.addEventListener) return;
    const f = () => setPc(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return pc;
}

export const MENU_PC: { href: string; label: string; tecla: string }[] = [
  { href: '#/', label: 'Início', tecla: '1' },
  { href: '#/play', label: 'Jogar', tecla: '2' },
  { href: '#/train', label: 'Treinar', tecla: '3' },
  { href: '#/train?aba=escola', label: 'Escola', tecla: '4' },
  { href: '#/aberturas', label: 'Aberturas', tecla: '0' },
  { href: '#/rankings', label: 'Liga', tecla: '5' },
  { href: '#/amigos', label: 'Amigos', tecla: '6' },
  { href: '#/colecao', label: 'Coleção', tecla: '7' },
  { href: '#/leilao', label: 'Leilão', tecla: 'L' },
  { href: '#/loja', label: 'Loja', tecla: '8' },
  { href: '#/profile', label: 'Perfil', tecla: '9' },
];

/** Para onde a tecla leva, ou null. Em partida os atalhos ficam desligados (sair sem querer perde o jogo). */
export function destinoDoAtalho(tecla: string, rota: string): string | null {
  if (rota === '/play' || rota === '/online') return null;
  const menu = MENU_PC.find((m) => m.tecla.toLowerCase() === tecla.toLowerCase());
  if (menu) return menu.href;
  if (rota !== '/') return null;
  return { o: '#/online', b: '#/bots', a: '#/play?opp=amigo', p: '#/train?aba=puzzles' }[tecla.toLowerCase()] ?? null;
}

export function ligarAtalhos(rota: () => string, win: Window = window): () => void {
  const f = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.('input, textarea, select, [contenteditable]') || win.document.querySelector('.modal')) return;
    const ir = destinoDoAtalho(e.key, rota());
    if (ir) { e.preventDefault(); win.location.hash = ir; }
  };
  win.addEventListener('keydown', f);
  return () => win.removeEventListener('keydown', f);
}

