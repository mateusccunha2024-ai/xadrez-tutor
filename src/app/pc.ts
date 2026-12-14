// Site no computador (tela larga com mouse): menu no topo, colunas e atalhos. Celular e APK não entram aqui.
import { useEffect, useRef, useState } from 'preact/hooks';

export const PC_MQ = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

export function usePC(): boolean {
  const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PC_MQ) : null);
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
  { href: '#/loja', label: 'Loja', tecla: '8' },
  { href: '#/profile', label: 'Perfil', tecla: '9' },
];

/** Para onde a tecla leva, ou null. Em partida os atalhos ficam desligados (sair sem querer perde o jogo). */
export function destinoDoAtalho(tecla: string, rota: string): string | null {
  if (rota === '/play' || rota === '/online') return null;
  const menu = MENU_PC.find((m) => m.tecla === tecla);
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

/** Empilha os cartões por coluna sem buracos: cada um ocupa as linhas de 4px da própria altura (grade densa). */
export function useColunasPC(pc: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const raiz = ref.current;
    if (!pc || !raiz || typeof ResizeObserver === 'undefined') return;
    const filhos = Array.from(raiz.children) as HTMLElement[];
    const medir = (el: HTMLElement) => { el.style.gridRowEnd = el.offsetHeight ? `span ${Math.ceil((el.offsetHeight + 12) / 4)}` : ''; };
    const ro = new ResizeObserver((es) => es.forEach((e) => medir(e.target as HTMLElement)));
    filhos.forEach((el) => { medir(el); ro.observe(el); });
    return () => { ro.disconnect(); filhos.forEach((el) => { el.style.gridRowEnd = ''; }); };
  });
  return ref;
}
