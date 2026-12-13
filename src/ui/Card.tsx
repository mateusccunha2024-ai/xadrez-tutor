import type { ComponentChildren } from 'preact';

export interface CardProps {
  title?: string;
  tone?: 'default' | 'accent';
  href?: string;
  onClick?: () => void;
  children?: ComponentChildren;
  /** Âncora para atalhos (ex.: o painel "Mais" da barra abre direto nesta seção). */
  id?: string;
}

export function Card({ title, tone = 'default', href, onClick, children, id }: CardProps) {
  const cls = `card${tone === 'accent' ? ' card--accent' : ''}`;
  const inner = (<>{title && <div class="card__title">{title}</div>}{children}</>);
  if (href !== undefined) return <a id={id} class={cls} href={href}>{inner}</a>;
  if (onClick) return <button id={id} type="button" class={cls} onClick={onClick}>{inner}</button>;
  return <section id={id} class={cls}>{inner}</section>;
}
