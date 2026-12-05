export type Expression = 'neutro' | 'feliz' | 'pensando' | 'alerta';

export const EXPRESSIONS: Expression[] = ['neutro', 'feliz', 'pensando', 'alerta'];

export function mascotSrc(expression: Expression, base: string = import.meta.env.BASE_URL): string {
  void expression;
  return `${base}brand/clever-hans.png`;
}

export interface MascotProps {
  expression?: Expression;
  size?: number;
  /** true = só decoração (alt vazio). */
  decorative?: boolean;
}

/** Mascote "Clever Hans" na expressão pedida. */
export function Mascot({ expression = 'neutro', size = 64, decorative = false }: MascotProps) {
  return (
    <img
      class="mascot"
      style={{ borderRadius: '50%', objectFit: 'cover' }}
      src={mascotSrc(expression)}
      width={size}
      height={size}
      alt={decorative ? '' : `Clever Hans, ${expression}`}
      decoding="async"
    />
  );
}
