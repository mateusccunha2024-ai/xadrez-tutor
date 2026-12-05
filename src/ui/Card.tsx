import type { ComponentChildren } from 'preact';

export interface CardProps {
  title?: string;
  tone?: 'default' | 'accent';
  href?: string;
  onClick?: () => void;
  children?: ComponentChildren;
}

export function Card({ title, tone = 'default', href, onClick, children }: CardProps) {
  const cls = `card${tone === 'accent' ? ' card--accent' : ''}`;
  const inner = (<>{title && <div class="card__title">{title}</div>}{children}</>);
  if (href !== undefined) return <a class={cls} href={href}>{inner}</a>;
  if (onClick) return <button type="button" class={cls} onClick={onClick}>{inner}</button>;
  return <section class={cls}>{inner}</section>;
}
