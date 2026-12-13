import type { Equipados } from '../platform/acessorios';

/**
 * Acessórios do Clever Hans (desenhos originais em SVG, caixa 256x256, a mesma do HansSvg).
 * Cabeça no alto (~y 46–100), olhos em y 106, pescoço em y 165–185, ombros abaixo de y 180.
 * Cabelo e roupa não ficam aqui: trocam partes do próprio HansSvg.
 * Peças com classe `acc-*` se mexem um pouco ao comemorar ou falar (mascot.css; animações curtas e finitas).
 */
export function Peca({ id }: { id: string }) {
  switch (id) {
    /* ---------- cabeça ---------- */
    case 'fita':
      return (
        <g>
          <path d="M86 84 Q128 70 170 84" stroke="#b82a2a" stroke-width="12" fill="none" stroke-linecap="round" />
          <path d="M86 81 Q128 67 170 81" stroke="#e8483f" stroke-width="5" fill="none" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '170px 84px' }}>
            <path d="M170 84 q14 -2 22 -12 q-4 12 -18 18 z" fill="#e8483f" />
            <path d="M170 84 q14 6 16 20 q-8 -8 -18 -12 z" fill="#b82a2a" />
          </g>
        </g>
      );
    case 'cartola':
      return (
        <g>
          <ellipse cx="128" cy="62" rx="54" ry="9" fill="#14141a" />
          <path d="M98 10 h60 l-3 52 h-54 z" fill="#23232b" />
          <path d="M98 10 h12 l-1 52 h-8 z" fill="#3a3a46" />
          <rect x="100" y="44" width="56" height="11" fill="#8e1b2e" />
          <rect x="100" y="44" width="56" height="3" fill="#b0283e" />
          <ellipse cx="128" cy="10" rx="30" ry="6" fill="#2e2e38" />
        </g>
      );
    case 'capelo':
      return (
        <g>
          <path d="M98 52 v18 q30 12 60 0 v-18 z" fill="#1d2a55" />
          <polygon points="68,48 128,26 188,48 128,70" fill="#33447f" stroke="#1d2a55" stroke-width="2" />
          <polygon points="68,48 128,26 128,34 84,48" fill="#46599a" />
          <circle cx="128" cy="48" r="4" fill="#f1c40f" />
          <g class="acc-balanca" style={{ transformOrigin: '128px 48px' }}>
            <path d="M128 48 L176 58 v28" stroke="#f1c40f" stroke-width="3" fill="none" />
            <path d="M171 84 h10 l2 14 h-14 z" fill="#f1c40f" />
          </g>
        </g>
      );
    case 'coroa':
      return (
        <g>
          <polygon points="94,70 98,32 113,52 128,24 143,52 158,32 162,70" fill="#f5c542" stroke="#a87b10" stroke-width="2.5" stroke-linejoin="round" />
          <polygon points="98,32 113,52 104,70 94,70" fill="#ffdc6b" />
          <rect x="94" y="60" width="68" height="11" rx="2" fill="#e0aa2a" />
          <circle cx="112" cy="65.5" r="3.5" fill="#2f86c9" /><circle cx="128" cy="65.5" r="4" fill="#c0392b" /><circle cx="144" cy="65.5" r="3.5" fill="#2f86c9" />
          <g class="acc-brilho">
            <circle cx="98" cy="32" r="4" fill="#fff6c7" /><circle cx="128" cy="24" r="4.5" fill="#fff6c7" /><circle cx="158" cy="32" r="4" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'boina':
      return (
        <g transform="rotate(-8 128 62)">
          <ellipse cx="128" cy="58" rx="54" ry="18" fill="#2b3a67" />
          <ellipse cx="120" cy="53" rx="36" ry="10" fill="#3a4c86" />
          <rect x="88" y="66" width="80" height="8" rx="3" fill="#f4f1ea" />
          {[1, 3, 5, 7, 9].map((i) => <rect key={i} x={88 + i * 8} y="66" width="8" height="8" fill="#2a1810" />)}
          <rect x="125" y="36" width="6" height="9" rx="2" fill="#2b3a67" />
        </g>
      );
    case 'fone':
      return (
        <g>
          <path d="M84 110 C78 36 178 36 172 110" stroke="#2c2f3a" stroke-width="10" fill="none" stroke-linecap="round" />
          <path d="M86 104 C82 44 174 44 170 104" stroke="#5b6fb5" stroke-width="3" fill="none" stroke-linecap="round" />
          <rect x="72" y="96" width="18" height="32" rx="8" fill="#2c2f3a" /><rect x="76" y="101" width="10" height="22" rx="4" fill="#5b6fb5" />
          <rect x="166" y="96" width="18" height="32" rx="8" fill="#2c2f3a" /><rect x="170" y="101" width="10" height="22" rx="4" fill="#5b6fb5" />
          <g class="acc-brilho">
            <path d="M192 100 q6 8 0 16" stroke="#7cc6ff" stroke-width="3" fill="none" stroke-linecap="round" />
            <path d="M200 94 q10 14 0 28" stroke="#7cc6ff" stroke-width="3" fill="none" stroke-linecap="round" />
          </g>
        </g>
      );
    case 'mago':
      return (
        <g>
          <ellipse cx="128" cy="64" rx="58" ry="10" fill="#3d2a7a" />
          <path d="M94 62 Q112 24 148 -4 Q146 30 162 62 z" fill="#5a3fb0" />
          <path d="M94 62 Q112 24 148 -4 Q126 32 118 62 z" fill="#6f55c9" />
          <path d="M96 54 Q128 62 160 54 L162 62 Q128 70 94 62 z" fill="#f1c40f" />
          <g class="acc-brilho" fill="#fff6c7">
            <path d="M134 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
            <path d="M118 42 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" />
            <circle cx="146" cy="40" r="2" />
          </g>
        </g>
      );
    case 'laco':
      return (
        <g>
          <path d="M86 86 C86 50 170 50 170 86 Q128 72 86 86 Z" fill="#c0392b" />
          {[[104, 70], [122, 62], [140, 62], [156, 70], [114, 78], [146, 78]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" fill="#f2f2f2" />)}
          <g class="acc-balanca" style={{ transformOrigin: '170px 84px' }}>
            <path d="M168 82 l18 -6 l-4 14 z M168 84 l16 10 l-12 6 z" fill="#a52f24" />
          </g>
        </g>
      );
    case 'gorro':
      return (
        <g>
          <path d="M84 90 C84 38 172 38 172 90 Z" fill="#2f7d5b" />
          <path d="M108 86 Q110 46 128 40 Q118 54 118 86 z M140 86 Q140 54 132 40 Q148 46 150 86 z" fill="#3a9670" />
          <rect x="82" y="78" width="92" height="16" rx="8" fill="#256249" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={88 + i * 12} y="80" width="6" height="12" rx="2" fill="#1d4d39" />)}
          <g class="acc-balanca" style={{ transformOrigin: '128px 40px' }}>
            <circle cx="128" cy="32" r="10" fill="#f1f1f1" /><circle cx="125" cy="29" r="3" fill="#fff" />
          </g>
        </g>
      );
    /* ---------- rosto ---------- */
    case 'oculos-sol':
      return (
        <g>
          <path d="M86 104 L100 104 M156 104 L170 104" stroke="#111" stroke-width="3" />
          <rect x="99" y="97" width="25" height="17" rx="7" fill="#14141a" stroke="#000" stroke-width="2" />
          <rect x="132" y="97" width="25" height="17" rx="7" fill="#14141a" stroke="#000" stroke-width="2" />
          <path d="M124 102 Q128 99 132 102" stroke="#111" stroke-width="3" fill="none" />
          <path class="acc-brilho" d="M103 102 l8 -2 M136 102 l8 -2" stroke="#6b6b80" stroke-width="2" stroke-linecap="round" />
        </g>
      );
    case 'monoculo':
      return (
        <g>
          <circle cx="145" cy="106" r="12" fill="#cfe8ff" fill-opacity=".2" stroke="#b8860b" stroke-width="3" />
          <path class="acc-brilho" d="M139 100 l5 -2" stroke="#fff" stroke-width="2" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '155px 114px' }}>
            <path d="M155 114 q12 24 2 46 q-4 12 6 24" stroke="#b8860b" stroke-width="2" fill="none" stroke-linecap="round" />
          </g>
        </g>
      );
    /* ---------- pescoço ---------- */
    case 'cachecol':
      return (
        <g>
          <path d="M100 176 Q128 194 156 176" stroke="#c22d2d" stroke-width="22" fill="none" stroke-linecap="round" />
          <path d="M100 172 Q128 188 156 172" stroke="#e04646" stroke-width="8" fill="none" stroke-linecap="round" />
          <path d="M112 182 l3 -12 M128 186 l3 -12 M144 182 l3 -12" stroke="#fff" stroke-width="4" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '146px 186px' }}>
            <path d="M144 186 l10 46" stroke="#c22d2d" stroke-width="16" stroke-linecap="round" />
            <path d="M147 204 l8 -2 M150 216 l8 -2" stroke="#fff" stroke-width="3" />
          </g>
        </g>
      );
    case 'borboleta':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 188px' }}>
          <path d="M128 188 L106 176 Q100 188 106 200 z" fill="#2a6fdb" />
          <path d="M128 188 L150 176 Q156 188 150 200 z" fill="#2a6fdb" />
          <path d="M128 188 L110 180 Q107 186 110 190 z M128 188 L146 180 Q149 186 146 190 z" fill="#5a95f0" />
          <rect x="121" y="182" width="14" height="12" rx="4" fill="#1b4fa3" />
        </g>
      );
    case 'gravata-xadrez':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 184px' }}>
          <path d="M121 182 h14 l-3 10 h-8 z" fill="#2a1810" />
          <path d="M124 192 h8 l8 42 l-12 14 l-12 -14 z" fill="#f4f1ea" stroke="#2a1810" stroke-width="2" stroke-linejoin="round" />
          {[0, 1, 2, 3, 4].map((r) => <rect key={r} x={r % 2 ? 128 : 122} y={198 + r * 8} width="6" height="4" fill="#2a1810" />)}
        </g>
      );
    case 'faixa':
      return (
        <g>
          <path d="M66 196 L190 256" stroke="#b8860b" stroke-width="20" stroke-linecap="round" />
          <path d="M66 196 L190 256" stroke="#f5c542" stroke-width="15" />
          <path d="M66 196 L190 256" stroke="#c0392b" stroke-width="4" />
          <g class="acc-brilho">
            <circle cx="128" cy="226" r="9" fill="#f5c542" stroke="#a87b10" stroke-width="2" />
            <path d="M128 220 l1.8 3.8 3.8 .6 -2.8 2.7 .7 3.9 -3.5 -1.9 -3.5 1.9 .7 -3.9 -2.8 -2.7 3.8 -.6z" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'medalha':
      return (
        <g>
          <path d="M108 180 L122 214 M148 180 L134 214" stroke="#2a6fdb" stroke-width="8" stroke-linecap="round" />
          <path d="M110 180 L123 210 M146 180 L133 210" stroke="#c0392b" stroke-width="3" stroke-linecap="round" />
          <g class="acc-balanca" style={{ transformOrigin: '128px 212px' }}>
            <circle cx="128" cy="228" r="15" fill="#f5c542" stroke="#a87b10" stroke-width="3" />
            <circle cx="128" cy="228" r="9" fill="#e0aa2a" />
            <path d="M124 235 h8 v-3 h-2 l2 -6 q-1 -6 -6 -6 q-2 2 0 4 l-3 3 2 2 2 -1 -1 4 h-2z" fill="#fff6c7" />
          </g>
        </g>
      );
    case 'capa':
      return (
        <g>
          <g class="acc-onda" style={{ transformOrigin: '128px 186px' }}>
            <path d="M30 256 C34 214 62 192 100 182 L108 192 C90 212 84 236 86 256 Z" fill="#8e1b2e" />
            <path d="M226 256 C222 214 194 192 156 182 L148 192 C166 212 172 236 170 256 Z" fill="#8e1b2e" />
            <path d="M30 256 C34 214 62 192 100 182 L104 188 C76 200 54 222 46 256 Z" fill="#b0283e" />
          </g>
          <path d="M106 190 Q128 198 150 190" stroke="#f5c542" stroke-width="2" fill="none" />
          <circle cx="106" cy="190" r="5" fill="#f5c542" stroke="#a87b10" stroke-width="2" />
          <circle cx="150" cy="190" r="5" fill="#f5c542" stroke="#a87b10" stroke-width="2" />
        </g>
      );
    default:
      return null;
  }
}

export function Acessorios({ equipados }: { equipados: Equipados }) {
  return (
    <svg class="mascot__acc" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      {equipados.pescoco && <g transform="translate(129 178) scale(.93) translate(-128 -182)"><Peca id={equipados.pescoco} /></g>}
      {[equipados.cabeca, equipados.rosto].filter((x): x is string => !!x).map((id) => (
        <g key={id} transform="translate(129 107) scale(.93) translate(-128 -106)"><Peca id={id} /></g>
      ))}
    </svg>
  );
}
