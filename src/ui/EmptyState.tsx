import type { ComponentChildren } from 'preact';
import { Mascot, type Expression } from './Mascot';

export interface EmptyStateProps {
  title: string;
  text?: string;
  mood?: Expression;
  action?: ComponentChildren;
}

export function EmptyState({ title, text, mood = 'neutro', action }: EmptyStateProps) {
  return (
    <div class="empty">
      <Mascot expression={mood} size={96} decorative />
      <h2 class="empty__title">{title}</h2>
      {text && <p class="empty__text">{text}</p>}
      {action}
    </div>
  );
}
