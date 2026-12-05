import type { ComponentChildren } from 'preact';

export interface NavItem { key: string; label: string; href: string; icon: ComponentChildren }

export interface BottomNavProps { items: NavItem[]; activeKey: string | null }

export function BottomNav({ items, activeKey }: BottomNavProps) {
  return (
    <nav class="bnav" aria-label="Principal">
      {items.map((it) => (
        <a key={it.key} class="bnav__item" href={it.href} aria-current={it.key === activeKey ? 'page' : undefined}>
          <span class="bnav__pill">{it.icon}</span>
          <span>{it.label}</span>
        </a>
      ))}
    </nav>
  );
}
