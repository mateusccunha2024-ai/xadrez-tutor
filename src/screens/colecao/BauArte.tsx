// Arte própria dos baús (SVG). `aberto` levanta a tampa.
import type { TipoBau } from '../../../server/src/economia/skins';

const COR: Record<TipoBau, [string, string, string, string]> = {
  madeira: ['#a0683a', '#c48a52', '#4a2c14', '#d9b45a'],
  real: ['#4b2a8f', '#6f45c4', '#1f0f45', '#ffcf3f'],
};

export default function BauArte({ tipo, size = 96 }: { tipo: TipoBau; size?: number }) {
  const [corpo, claro, traco, metal] = COR[tipo];
  return (
    <svg class="cl-bau" viewBox="0 0 120 110" width={size} height={(size * 110) / 120} aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="103" rx="46" ry="5" fill="#000" opacity=".25" />
      <rect x="18" y="52" width="84" height="48" rx="7" fill={corpo} stroke={traco} stroke-width="3" />
      <rect x="18" y="66" width="84" height="6" fill={traco} opacity=".35" />
      <rect x="30" y="52" width="8" height="48" fill={metal} /><rect x="82" y="52" width="8" height="48" fill={metal} />
      <rect class="cl-bau__luz" x="24" y="46" width="72" height="10" rx="5" fill="#fff6c7" />
      <g class="cl-bau__tampa">
        <path d="M16 54 C16 24 36 14 60 14 C84 14 104 24 104 54 Z" fill={claro} stroke={traco} stroke-width="3" />
        <path d="M30 54 C30 34 32 24 38 20 L38 54 Z M82 54 V20 C88 24 90 34 90 54 Z" fill={metal} />
        <rect x="14" y="48" width="92" height="9" rx="3" fill={metal} stroke={traco} stroke-width="2" />
      </g>
      <g class="cl-bau__fecho">
        <rect x="50" y="48" width="20" height="24" rx="4" fill={metal} stroke={traco} stroke-width="2.5" />
        {tipo === 'real'
          ? <path d="M54 65 l-1 -10 4 4 3 -7 3 7 4 -4 -1 10 z" fill={traco} />
          : <path d="M60 55 a4 4 0 0 1 2 7.5 V67 h-4 v-4.500 A4 4 0 0 1 60 55z" fill={traco} />}
      </g>
    </svg>
  );
}
