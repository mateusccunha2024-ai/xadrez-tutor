import type { ComponentChildren } from 'preact';

export interface NavItem { key: string; label: string; href: string; icon: ComponentChildren; badge?: boolean }

export interface BottomNavProps { items: NavItem[]; activeKey: string | null; /** Fica no fim da barra (ex.: a seta do painel "Mais"). */ extra?: ComponentChildren }

export function BottomNav({ items, activeKey, extra }: BottomNavProps) {
  return (
    <nav class="bnav" aria-label="Principal">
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
