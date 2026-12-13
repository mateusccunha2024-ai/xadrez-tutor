import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export interface NavItem { key: string; label: string; href: string; icon: ComponentChildren; badge?: boolean }

export interface BottomNavProps { items: NavItem[]; activeKey: string | null; /** Fica no fim da barra (ex.: a seta do painel "Mais"). */ extra?: ComponentChildren }

/** Altura real ocupada pela barra (cresce com a fonte do sistema): vira --nav-real no <html>, usado no respiro do conteúdo. */
function useAlturaReal() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const raiz = document.documentElement;
    const medir = () => {
      const r = el.getBoundingClientRect();
      raiz.style.setProperty('--nav-real', r.height > 0 && r.top > innerHeight / 2 ? `${Math.ceil(innerHeight - r.top)}px` : '0px');
    };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    addEventListener('resize', medir);
    return () => { ro.disconnect(); removeEventListener('resize', medir); raiz.style.removeProperty('--nav-real'); };
  }, []);
  return ref;
}

export function BottomNav({ items, activeKey, extra }: BottomNavProps) {
  const ref = useAlturaReal();
  return (
    <nav ref={ref} class="bnav" aria-label="Principal">
      {items.map((it) => (
        <a key={it.key} class="bnav__item" href={it.href} aria-current={it.key === activeKey ? 'page' : undefined}>
          <span class="bnav__pill">{it.icon}{it.badge && <span class="bnav__dot" aria-hidden="true" />}</span>
          <span>{it.label}{it.badge && <span class="sr-only"> (novidade)</span>}</span>
        </a>
      ))}
      {extra}
    </nav>
  );
}
