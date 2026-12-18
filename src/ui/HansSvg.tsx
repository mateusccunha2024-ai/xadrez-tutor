// Clever Hans "cinema": poses recortadas por IA (scripts/arte/recorte.py) com luz de contorno gravada
// (scripts/arte/hans-cine.py), todas no mesmo quadro. As seis ficam empilhadas e só a do estado aparece:
// a nova entra por cima com fade e a anterior só some depois (sem piscar o fundo nem fantasma).
// O palco (círculo com luz de estúdio) fica atrás; a cabeça e os chapéus saem por cima do círculo.
// No quadro 256x256 do mascote: olhos em ~(112,107) e (146,107), gola da camiseta em ~y 190.
import type { EstadoMascote } from './mascotEstado';

const EXPRESSAO: Partial<Record<string, string>> = {
  falando: 'falando',
  pensando: 'pensando',
  comemorando: 'feliz',
  preocupado: 'preocupado',
  triste: 'preocupado',
  surpreso: 'surpreso',
};

export const POSES = ['neutro', 'falando', 'feliz', 'pensando', 'preocupado', 'surpreso'] as const;

export const expressaoDoEstado = (estado: EstadoMascote | string): string | undefined => EXPRESSAO[estado];

/** Pose mostrada em cada estado (neutro quando o estado não tem expressão própria). */
export const poseDoEstado = (estado: EstadoMascote | string): string => EXPRESSAO[estado] ?? 'neutro';

/** `estatico`: só a pose do estado (vitrines com dezenas de miniaturas não carregam as seis). */
/** `corte`: máscara do chapéu (corteDoChapeu), que esconde o cabelo que ficaria por fora dele. */
export function HansSvg({ estado = 'parado', size = 64, estatico = false, corte }: { estado?: EstadoMascote | string; size?: number; estatico?: boolean; corte?: string }) {
  const base = import.meta.env.BASE_URL;
  const pose = poseDoEstado(estado);
  return (
    <span class="hans" aria-hidden="true">
      <span class="hans__palco" />
      <span class="hans__recorte">
        <span class={`hans__quadro${corte ? ' hans__quadro--corte' : ''}`} style={corte ? ({ '--corte': corte } as Record<string, string>) : undefined}>
          {(estatico ? [pose] : POSES).map((p) => (
            <img
              key={p}
              class={`hans__pose${p === pose ? ' hans__pose--ativa' : ''}`}
              src={`${base}brand/cine/hans-${p}-320.webp`}
              srcset={`${base}brand/cine/hans-${p}-320.webp 320w, ${base}brand/cine/hans-${p}-640.webp 640w`}
              sizes={`${Math.round(size * 0.85)}px`}
              alt=""
              decoding="async"
              draggable={false}
            />
          ))}
        </span>
      </span>
      {pose === 'neutro' && (
        <svg class="hans__olhos" viewBox="0 0 256 256" focusable="false">
          <rect class="hans__palpebra" x="105" y="102" width="14" height="9" rx="4" fill="#c98660" />
          <rect class="hans__palpebra" x="139" y="102" width="14" height="9" rx="4" fill="#c98660" />
        </svg>
      )}
    </span>
  );
}
