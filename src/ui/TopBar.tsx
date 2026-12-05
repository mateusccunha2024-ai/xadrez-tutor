import type { ComponentChildren } from 'preact';
import { IconBack } from './icons';

export interface TopBarProps {
  title: string;
  /** href de volta (ex.: '#/'); omite o botão se não houver. */
  backHref?: string;
  right?: ComponentChildren;
}

export function TopBar({ title, backHref, right }: TopBarProps) {
  return (
    <header class="topbar">
      {backHref && (<a class="topbar__btn" href={backHref} aria-label="Voltar"><IconBack width={24} height={24} /></a>)}
      <h1 class="topbar__title">{title}</h1>
      {right}
    </header>
  );
}
