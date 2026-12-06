import { Acessorios } from './MascotAcessorios';
import { lerEquipados, type Equipados } from '../platform/acessorios';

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
  /** Acessórios a mostrar; padrão = os escolhidos pelo aluno no Perfil. */
  acessorios?: Equipados;
}

/** Mascote "Clever Hans" na expressão pedida. */
export function Mascot({ expression = 'neutro', size = 64, decorative = false, acessorios }: MascotProps) {
  const eq = acessorios ?? lerEquipados(typeof localStorage === 'undefined' ? null : localStorage);
  const img = (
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
  if (!eq.cabeca && !eq.rosto && !eq.pescoco) return img;
  return (
    <span class="mascot-wrap" style={{ width: size, height: size }}>
      {img}
      <Acessorios equipados={eq} />
    </span>
  );
}
