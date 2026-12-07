import { Acessorios } from './MascotAcessorios';
import { lerEquipados, type Equipados } from '../platform/acessorios';
import { ESTADOS, estadoDeExpressao, type EstadoMascote, type Expression } from './mascotEstado';
import './mascot.css';

export type { Expression, EstadoMascote };
export const EXPRESSIONS: Expression[] = ['neutro', 'feliz', 'pensando', 'alerta'];
export { ESTADOS };

export function mascotSrc(expression: Expression, base: string = import.meta.env.BASE_URL): string {
  void expression;
  return `${base}brand/clever-hans.png`;
}

export interface MascotProps {
  expression?: Expression;
  /** Estado animado (parado, falando, pensando, comemorando, preocupado, apontando). Vence `expression`. */
  estado?: EstadoMascote;
  size?: number;
  /** true = só decoração (alt vazio). */
  decorative?: boolean;
  /** Acessórios a mostrar; padrão = os escolhidos pelo aluno no Perfil. */
  acessorios?: Equipados;
}

const STAR = 'M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z';

/** Efeitos de cada estado (só opacity/transform; o CSS mostra o do estado atual com transição suave). */
function Efeitos() {
  return (
    <>
      <svg class="mascot2__fx mascot2__fx--falando" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path class="m2-onda m2-onda--1" d="M88 40 q6 10 0 20" />
        <path class="m2-onda m2-onda--2" d="M95 33 q11 17 0 34" />
      </svg>
      <svg class="mascot2__fx mascot2__fx--pensando" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle class="m2-ponto m2-ponto--1" cx="76" cy="24" r="2.6" />
        <circle class="m2-ponto m2-ponto--2" cx="84" cy="15" r="3.6" />
        <circle class="m2-ponto m2-ponto--3" cx="93" cy="6" r="5" />
      </svg>
      <svg class="mascot2__fx mascot2__fx--comemorando" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <g transform="translate(12 18)"><path class="m2-brilho m2-brilho--1" d={STAR} /></g>
        <g transform="translate(88 12)"><path class="m2-brilho m2-brilho--2" d={STAR} /></g>
        <g transform="translate(95 50)"><path class="m2-brilho m2-brilho--3" d={STAR} /></g>
      </svg>
      <svg class="mascot2__fx mascot2__fx--preocupado" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <g transform="translate(84 22)"><path class="m2-gota" d="M0 -8 C4 -2 6 2 0 6 C-6 2 -4 -2 0 -8 Z" /></g>
      </svg>
      <svg class="mascot2__fx mascot2__fx--apontando" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path class="m2-seta" d="M70 52 H92 M83 43 L92 52 L83 61" />
      </svg>
    </>
  );
}

/** Mascote "Clever Hans" com estados animados e troca suave entre eles. */
export function Mascot({ expression = 'neutro', estado, size = 64, decorative = false, acessorios }: MascotProps) {
  const eq = acessorios ?? lerEquipados(typeof localStorage === 'undefined' ? null : localStorage);
  const st = estado ?? estadoDeExpressao(expression);
  return (
    <span class="mascot-wrap mascot2" data-estado={st} style={{ width: size, height: size }}>
      <span class="mascot2__pose">
        <span class="mascot2__corpo">
          <img
            class="mascot"
            style={{ borderRadius: '50%', objectFit: 'cover' }}
            src={mascotSrc(expression)}
            width={size}
            height={size}
            alt={decorative ? '' : `Clever Hans, ${st}`}
            decoding="async"
          />
          {(eq.cabeca || eq.rosto || eq.pescoco) && <Acessorios equipados={eq} />}
        </span>
      </span>
      <Efeitos />
    </span>
  );
}
