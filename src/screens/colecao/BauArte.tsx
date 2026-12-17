// Arte própria dos baús (SVG). A tampa levanta quando o baú abre. Cada baú tem cor e emblema próprios.
import type { TipoBau } from '../../../server/src/economia/skins';

/** corpo, tampa (mais clara), contorno, metal. */
const COR: Record<TipoBau, [string, string, string, string]> = {
  madeira: ['#a0683a', '#c48a52', '#4a2c14', '#d9b45a'],
  prata: ['#7d8794', '#b9c2cd', '#2f343c', '#eef2f7'],
  real: ['#4b2a8f', '#6f45c4', '#1f0f45', '#ffcf3f'],
  mestre: ['#123b38', '#2a6d66', '#061816', '#f2c94c'],
};

/** Emblema no fecho: fechadura, torre, coroa e rei. */
function Emblema({ tipo, cor }: { tipo: TipoBau; cor: string }) {
  if (tipo === 'real') return <path d="M54 65 l-1 -10 4 4 3 -7 3 7 4 -4 -1 10 z" fill={cor} />;
  if (tipo === 'prata') return <path d="M54 54 h3 v2 h2 v-2 h2 v2 h2 v-2 h3 v5 l-2 1 v5 h2 v3 h-12 v-3 h2 v-5 l-2 -1 z" fill={cor} />;
  if (tipo === 'mestre') return <path d="M59 52 h2 v2 h2 v2 h-2 v2 a5 5 0 0 1 4 5 l-1 3 h-8 l-1 -3 a5 5 0 0 1 4 -5 v-2 h-2 v-2 h2 z M54 67 h12 v2 h-12 z" fill={cor} />;
  return <path d="M60 55 a4 4 0 0 1 2 7.5 V67 h-4 v-4.500 A4 4 0 0 1 60 55z" fill={cor} />;
}

export default function BauArte({ tipo, size = 96 }: { tipo: TipoBau; size?: number }) {
  const [corpo, claro, traco, metal] = COR[tipo] ?? COR.madeira;
  return (
    <svg class={`cl-bau cl-bau--${tipo}`} viewBox="0 0 120 110" width={size} height={(size * 110) / 120} aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="103" rx="46" ry="5" fill="#000" opacity=".25" />
      <rect x="18" y="52" width="84" height="48" rx="7" fill={corpo} stroke={traco} stroke-width="3" />
      <rect x="18" y="66" width="84" height="6" fill={traco} opacity=".35" />
      <rect x="30" y="52" width="8" height="48" fill={metal} /><rect x="82" y="52" width="8" height="48" fill={metal} />
      {tipo === 'mestre' && <path d="M18 88 h84 M18 94 h84" stroke={metal} stroke-width="1.5" opacity=".55" />}
      <rect class="cl-bau__luz" x="24" y="46" width="72" height="10" rx="5" fill="#fff6c7" />
      <g class="cl-bau__tampa">
        <path d="M16 54 C16 24 36 14 60 14 C84 14 104 24 104 54 Z" fill={claro} stroke={traco} stroke-width="3" />
        <path d="M30 54 C30 34 32 24 38 20 L38 54 Z M82 54 V20 C88 24 90 34 90 54 Z" fill={metal} />
        {(tipo === 'real' || tipo === 'mestre') && <circle cx="60" cy="32" r="5" fill={metal} stroke={traco} stroke-width="2" />}
        <rect x="14" y="48" width="92" height="9" rx="3" fill={metal} stroke={traco} stroke-width="2" />
      </g>
      <g class="cl-bau__fecho">
        <rect x="50" y="48" width="20" height="24" rx="4" fill={metal} stroke={traco} stroke-width="2.5" />
        <Emblema tipo={tipo} cor={traco} />
      </g>
    </svg>
  );
}
