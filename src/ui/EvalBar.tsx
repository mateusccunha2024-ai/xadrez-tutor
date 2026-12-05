import { clampPercent, evalDescription } from './board-logic';

export interface EvalBarProps {
  /** Parte das brancas, 0–100. */
  whitePercent: number;
  /** Texto da avaliação, ex.: "+1.2" ou "M3". */
  label: string;
}

/** Barra de avaliação horizontal: brancas à esquerda. O número sempre aparece (nunca só cor). */
export function EvalBar({ whitePercent, label }: EvalBarProps) {
  const p = clampPercent(whitePercent);
  const whiteAhead = p >= 50;
  return (
    <div class="evalbar" role="img" aria-label={evalDescription(label, p)}>
      <div class="evalbar__fill" style={{ width: `${p}%` }} />
      <span class={`evalbar__label ${whiteAhead ? 'evalbar__label--left' : 'evalbar__label--right'}`} aria-hidden="true">{label}</span>
    </div>
  );
}
