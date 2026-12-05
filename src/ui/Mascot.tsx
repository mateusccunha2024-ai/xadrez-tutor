export type Expression = 'neutro' | 'feliz' | 'pensando' | 'alerta';

export const EXPRESSIONS: Expression[] = ['neutro', 'feliz', 'pensando', 'alerta'];

export function mascotSrc(expression: Expression, base: string = import.meta.env.BASE_URL): string {
  return `${base}brand/mestre-bispo-${expression}.svg`;
}

export interface MascotProps {
  expression?: Expression;
  size?: number;
  /** true = só decoração (alt vazio). */
  decorative?: boolean;
}

/** Mascote "Mestre Bispo" na expressão pedida. */
export function Mascot({ expression = 'neutro', size = 64, decorative = false }: MascotProps) {
  return (
    <img
      class="mascot"
      src={mascotSrc(expression)}
      width={size}
      height={size}
      alt={decorative ? '' : `Mestre Bispo, ${expression}`}
      decoding="async"
    />
  );
}
