// Clever Hans: ilustrações oficiais (public/brand). A base (clever-hans.webp, 1313x1198) fica sempre embaixo,
// recortada para o mesmo enquadramento das expressões (hans-*.webp, quadradas, fundo preto). A expressão do
// estado entra por cima com um fade curto em <img> (opacity em elemento HTML é composta na GPU, leve no J6).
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

export const expressaoDoEstado = (estado: EstadoMascote | string): string | undefined => EXPRESSAO[estado];

export function HansSvg({ estado = 'parado' }: { estado?: EstadoMascote | string }) {
  const base = import.meta.env.BASE_URL;
  const exp = expressaoDoEstado(estado);
  return (
    <span class="hans" aria-hidden="true">
      <span class="hans__quadro">
        <img class="hans__base" src={`${base}brand/clever-hans.webp`} alt="" decoding="async" draggable={false} />
        {exp && <img key={exp} class="hans__exp" src={`${base}brand/hans-${exp}.webp`} alt="" decoding="async" draggable={false} />}
      </span>
      {!exp && (
        <svg class="hans__olhos" viewBox="0 0 256 256" focusable="false">
          <rect class="hans__palpebra" x="105" y="102" width="14" height="9" rx="4" fill="#c98660" />
          <rect class="hans__palpebra" x="139" y="102" width="14" height="9" rx="4" fill="#c98660" />
        </svg>
      )}
    </span>
  );
}
