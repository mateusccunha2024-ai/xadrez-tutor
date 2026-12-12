import type { Equipados } from '../platform/acessorios';

/**
 * Desenhos originais em SVG (caixa 256x256, a mesma do Hans de fraque), com luz e sombra em camadas chapadas.
 * Peças com classe `acc-*` se mexem um pouco ao comemorar ou falar (mascot.css; animações curtas e finitas).
 */
export function Peca({ id }: { id: string }) {
  switch (id) {
    /* ---------- cabeça ---------- */
    case 'fita':
      return (
        <g>
          <path d="M96 78 Q124 64 156 72" stroke="#b82a2a" stroke-width="10" fill="none" stroke-linecap="round" />
          <path d="M96 76 Q124 62 156 70" stroke="#e8483f" stroke-width="5" fill="none" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '156px 72px' }}>
            <path d="M156 72 q14 -4 22 -14 q-4 12 -18 18 z" fill="#e8483f" />
            <path d="M156 72 q16 4 20 18 q-10 -6 -20 -10 z" fill="#b82a2a" />
          </g>
        </g>
      );
    case 'cartola':
      return (
        <g transform="rotate(-10 122 58)">
          <ellipse cx="122" cy="64" rx="40" ry="8" fill="#14141a" />
          <path d="M98 22 h48 l-3 42 h-42 z" fill="#23232b" />
          <path d="M98 22 h10 l-1 42 h-6 z" fill="#3a3a46" />
          <rect x="100" y="48" width="44" height="9" fill="#8e1b2e" />
          <rect x="100" y="48" width="44" height="3" fill="#b0283e" />
          <ellipse cx="122" cy="22" rx="24" ry="5" fill="#2e2e38" />
        </g>
      );
    case 'capelo':
      return (
        <g transform="rotate(-8 125 58)">
          <path d="M102 60 v16 q23 11 46 0 v-16 z" fill="#1d2a55" />
          <polygon points="80,56 125,38 172,56 125,74" fill="#33447f" stroke="#1d2a55" stroke-width="2" />
          <polygon points="80,56 125,38 125,46 92,56" fill="#46599a" />
          <circle cx="125" cy="56" r="3.5" fill="#f1c40f" />
          <g class="acc-balanca" style={{ transformOrigin: '125px 56px' }}>
            <path d="M125 56 L162 64 v24" stroke="#f1c40f" stroke-width="3" fill="none" />
            <path d="M157 86 h10 l2 14 h-14 z" fill="#f1c40f" />
            <path d="M159 88 v10 M163 88 v10" stroke="#c99a00" stroke-width="1.5" />
          </g>
        </g>
      );
    case 'coroa':
      return (
        <g transform="rotate(-8 124 56)">
          <polygon points="96,72 100,38 113,56 124,30 135,56 148,38 152,72" fill="#f5c542" stroke="#a87b10" stroke-width="2.5" stroke-linejoin="round" />
          <polygon points="100,38 113,56 104,72 96,72" fill="#ffdc6b" />
          <rect x="96" y="64" width="56" height="9" rx="2" fill="#e0aa2a" />
          <circle cx="112" cy="68.5" r="3" fill="#2f86c9" /><circle cx="124" cy="68.5" r="3.5" fill="#c0392b" /><circle cx="136" cy="68.5" r="3" fill="#2f86c9" />
          <g class="acc-brilho">
            <circle cx="100" cy="38" r="4" fill="#fff6c7" /><circle cx="124" cy="30" r="4.5" fill="#fff6c7" /><circle cx="148" cy="38" r="4" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'boina':
      return (
        <g transform="rotate(-12 124 62)">
          <ellipse cx="124" cy="60" rx="42" ry="15" fill="#2b3a67" />
          <ellipse cx="118" cy="56" rx="30" ry="9" fill="#3a4c86" />
          <rect x="92" y="66" width="64" height="7" rx="3" fill="#f4f1ea" />
          {[1, 3, 5, 7].map((i) => <rect key={i} x={92 + i * 8} y="66" width="8" height="7" fill="#2a1810" />)}
          <rect x="121" y="40" width="5" height="8" rx="2" fill="#2b3a67" />
        </g>
      );
    case 'fone':
      return (
        <g>
          <path d="M98 96 C92 54 150 34 170 70" stroke="#2c2f3a" stroke-width="9" fill="none" stroke-linecap="round" />
          <path d="M99 92 C95 58 146 40 166 70" stroke="#5b6fb5" stroke-width="3" fill="none" stroke-linecap="round" />
          <rect x="160" y="66" width="20" height="30" rx="9" fill="#2c2f3a" transform="rotate(-14 170 81)" />
          <rect x="164" y="71" width="11" height="20" rx="5" fill="#5b6fb5" transform="rotate(-14 170 81)" />
          <g class="acc-brilho">
            <path d="M188 62 q6 6 0 14" stroke="#7cc6ff" stroke-width="3" fill="none" stroke-linecap="round" />
            <path d="M196 56 q10 12 0 26" stroke="#7cc6ff" stroke-width="3" fill="none" stroke-linecap="round" />
          </g>
        </g>
      );
    case 'mago':
      return (
        <g transform="rotate(-14 122 62)">
          <ellipse cx="122" cy="66" rx="44" ry="9" fill="#3d2a7a" />
          <path d="M96 64 Q112 30 132 -2 Q136 30 150 64 z" fill="#5a3fb0" />
          <path d="M96 64 Q112 30 132 -2 Q120 34 112 64 z" fill="#6f55c9" />
          <path d="M100 56 Q124 62 148 56 L150 64 Q124 70 98 64 z" fill="#f1c40f" />
          <g class="acc-brilho" fill="#fff6c7">
            <path d="M126 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
            <path d="M114 42 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" />
            <circle cx="138" cy="40" r="2" />
          </g>
        </g>
      );
    case 'laco':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '150px 74px' }}>
          <path d="M150 74 q-20 -18 -24 -2 q2 14 24 2 z" fill="#e05a8a" />
          <path d="M150 74 q22 -16 24 0 q-2 14 -24 0 z" fill="#e05a8a" />
          <path d="M150 74 q-18 -12 -20 -2 q8 4 20 2 z" fill="#f28db0" />
          <path d="M150 76 l-6 20 M152 76 l8 18" stroke="#c23e6e" stroke-width="4" stroke-linecap="round" />
          <circle cx="150" cy="74" r="6" fill="#c23e6e" />
        </g>
      );
    case 'gorro':
      return (
        <g transform="rotate(-8 122 60)">
          <path d="M90 76 Q92 32 122 30 Q152 32 156 76 z" fill="#2f7d5b" />
          <path d="M108 72 Q110 40 122 32 Q116 44 116 72 z M132 72 Q134 44 128 32 Q140 40 140 72 z" fill="#3a9670" />
          <rect x="88" y="66" width="70" height="14" rx="7" fill="#256249" />
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={93 + i * 11} y="68" width="5" height="10" rx="2" fill="#1d4d39" />)}
          <g class="acc-balanca" style={{ transformOrigin: '122px 34px' }}>
            <circle cx="122" cy="26" r="9" fill="#f1f1f1" /><circle cx="119" cy="23" r="3" fill="#fff" />
          </g>
        </g>
      );
    /* ---------- rosto ---------- */
    case 'oculos-sol':
      return (
        <g>
          <path d="M84 100 L150 92" stroke="#111" stroke-width="3" />
          <rect x="94" y="90" width="30" height="20" rx="8" fill="#14141a" stroke="#000" stroke-width="2" />
          <path d="M80 102 q2 -8 10 -8 v10 q-6 4 -10 -2 z" fill="#14141a" />
          <path d="M124 96 L168 86" stroke="#111" stroke-width="3" stroke-linecap="round" />
          <path class="acc-brilho" d="M99 96 l9 -3 M100 102 l14 -5" stroke="#6b6b80" stroke-width="2" stroke-linecap="round" />
        </g>
      );
    case 'monoculo':
      return (
        <g>
          <circle cx="110" cy="100" r="14" fill="#cfe8ff" fill-opacity=".25" stroke="#b8860b" stroke-width="3.5" />
          <circle cx="110" cy="100" r="11" fill="none" stroke="#f0c75e" stroke-width="1.5" />
          <path class="acc-brilho" d="M104 92 l6 -2" stroke="#fff" stroke-width="2" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '120px 110px' }}>
            <path d="M120 110 q12 20 2 46 q-4 10 6 22" stroke="#b8860b" stroke-width="2" fill="none" stroke-linecap="round" />
          </g>
        </g>
      );
    /* ---------- pescoço ---------- */
    case 'cachecol':
      return (
        <g>
          <path d="M92 160 Q132 182 178 158" stroke="#c22d2d" stroke-width="20" fill="none" stroke-linecap="round" />
          <path d="M92 156 Q132 176 178 154" stroke="#e04646" stroke-width="8" fill="none" stroke-linecap="round" />
          <path d="M108 168 l4 -12 M126 172 l4 -12 M144 172 l4 -12 M162 166 l4 -12" stroke="#fff" stroke-width="4" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '154px 170px' }}>
            <path d="M152 168 l12 40" stroke="#c22d2d" stroke-width="16" stroke-linecap="round" />
            <path d="M155 184 l8 -2 M158 196 l8 -2" stroke="#fff" stroke-width="3" />
            <path d="M158 212 l-2 8 M164 210 l0 8 M170 208 l2 8" stroke="#c22d2d" stroke-width="3" stroke-linecap="round" />
          </g>
        </g>
      );
    case 'borboleta':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 194px' }}>
          <path d="M128 194 L100 180 Q94 194 100 208 z" fill="#2a6fdb" />
          <path d="M128 194 L156 180 Q162 194 156 208 z" fill="#2a6fdb" />
          <path d="M128 194 L104 184 Q101 192 104 196 z M128 194 L152 184 Q155 192 152 196 z" fill="#5a95f0" />
          <rect x="120" y="187" width="16" height="14" rx="4" fill="#1b4fa3" />
        </g>
      );
    case 'gravata-xadrez':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 192px' }}>
          <path d="M120 190 h16 l-3 10 h-10 z" fill="#2a1810" />
          <path d="M123 200 h10 l8 40 l-13 14 l-13 -14 z" fill="#f4f1ea" stroke="#2a1810" stroke-width="2" stroke-linejoin="round" />
          {[0, 1, 2, 3, 4].map((r) => <rect key={r} x={r % 2 ? 128 : 122} y={206 + r * 8} width="6" height="4" fill="#2a1810" />)}
        </g>
      );
    case 'faixa':
      return (
        <g>
          <path d="M84 150 L184 196" stroke="#b8860b" stroke-width="18" stroke-linecap="round" />
          <path d="M84 150 L184 196" stroke="#f5c542" stroke-width="13" stroke-linecap="round" />
          <path d="M84 150 L184 196" stroke="#c0392b" stroke-width="4" stroke-linecap="round" />
          <g class="acc-brilho">
            <circle cx="134" cy="173" r="8" fill="#f5c542" stroke="#a87b10" stroke-width="2" />
            <path d="M134 168 l1.6 3.4 3.4 .5 -2.5 2.4 .6 3.5 -3.1 -1.7 -3.1 1.7 .6 -3.5 -2.5 -2.4 3.4 -.5z" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'medalha':
      return (
        <g>
          <path d="M112 186 L124 214 M144 186 L132 214" stroke="#2a6fdb" stroke-width="8" stroke-linecap="round" />
          <path d="M114 186 L125 210 M142 186 L131 210" stroke="#c0392b" stroke-width="3" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '128px 212px' }}>
            <circle cx="128" cy="226" r="14" fill="#f5c542" stroke="#a87b10" stroke-width="3" />
            <circle cx="128" cy="226" r="9" fill="#e0aa2a" />
            <path d="M124 233 h8 v-3 h-2 l2 -6 q-1 -6 -6 -6 q-2 2 0 4 l-3 3 2 2 2 -1 -1 4 h-2z" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'capa':
      return (
        <g>
          <g class="acc-onda" style={{ transformOrigin: '128px 160px' }}>
            <path d="M84 156 Q128 178 172 156 L188 240 Q128 220 68 240 z" fill="#8e1b2e" />
            <path d="M84 156 Q100 166 110 168 L96 236 Q80 238 68 240 z" fill="#b0283e" />
            <path d="M68 240 Q128 220 188 240" stroke="#f5c542" stroke-width="3" fill="none" />
          </g>
          <circle cx="128" cy="168" r="7" fill="#f5c542" stroke="#a87b10" stroke-width="2" />
        </g>
      );
    default:
      return null;
  }
}

export function Acessorios({ equipados }: { equipados: Equipados }) {
  const ordem = [equipados.pescoco, equipados.cabeca, equipados.rosto].filter((x): x is string => !!x);
  return (
    <svg class="mascot__acc" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      {ordem.map((id) => <Peca key={id} id={id} />)}
    </svg>
  );
}
