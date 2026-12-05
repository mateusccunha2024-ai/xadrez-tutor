import { MOVE_CLASS, type MoveClass } from './moves';

export interface MoveBadgeProps {
  kind: MoveClass;
  /** Só o ícone (o rótulo vira texto para leitor de tela). */
  compact?: boolean;
}

export function MoveBadge({ kind, compact }: MoveBadgeProps) {
  const m = MOVE_CLASS[kind];
  return (
    <span class={`mbadge${compact ? ' mbadge--icon' : ''}`} style={{ '--mv': m.color }}>
      <span class="mbadge__icon" aria-hidden="true">{m.icon}</span>
      {compact ? <span class="sr-only">{m.label}</span> : m.label}
    </span>
  );
}
