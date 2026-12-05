import type { ComponentChildren } from 'preact';
import { clampPercent } from './board-logic';

export interface ProgressRingProps {
  value: number; // 0–100
  size?: number;
  stroke?: number;
  label: string; // para leitor de tela
  children?: ComponentChildren;
}

export function ProgressRing({ value, size = 72, stroke = 8, label, children }: ProgressRingProps) {
  const v = clampPercent(value);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div class="ring" style={{ width: `${size}px`, height: `${size}px` }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle class="ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} />
        <circle class="ring__bar" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - v / 100)} />
      </svg>
      <div class="ring__center">{children ?? `${Math.round(v)}%`}</div>
    </div>
  );
}
