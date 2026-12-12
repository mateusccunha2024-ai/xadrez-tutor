// Clever Hans, visual "mordomo de fraque" (desenho original em SVG, caixa 256x256, a mesma dos acessórios).
// As partes que se mexem têm classes próprias; o CSS (mascot.css) as anima conforme data-estado e
// data-pisca/data-orelha do Mascot. Piscar e orelha são disparados por timer (transição curta), nunca
// por animação infinita em filhos de SVG, que custaria um quadro por frame no Android antigo.

export function HansSvg() {
  return (
    <svg class="hans" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <circle cx="128" cy="128" r="128" fill="#1e2a36" />
      {/* fraque, colete e colarinho */}
      <path d="M44 256 C48 212 80 190 128 188 C176 190 208 212 212 256 Z" fill="#1a1a22" />
      <path d="M84 208 L112 190 L128 236 L104 256 Z M172 208 L144 190 L128 236 L152 256 Z" fill="#2b2b36" />
      <path d="M110 190 L128 236 L146 190 Z" fill="#f4f1ea" />
      <path d="M128 214 L128 256" stroke="#d9d3c6" stroke-width="2" />
      <circle cx="128" cy="226" r="2.4" fill="#c99a2e" /><circle cx="128" cy="242" r="2.4" fill="#c99a2e" />
      {/* orelha de trás e orelha da frente */}
      <path d="M118 66 L126 40 L138 62 Z" fill="#7d4f31" />
      <g class="hans__orelha">
        <path d="M102 70 L106 34 L128 60 Z" fill="#9a6440" stroke="#2a1810" stroke-width="4" stroke-linejoin="round" />
        <path d="M108 62 L109 46 L119 59 Z" fill="#c98f6a" />
      </g>
      {/* cabeça e pescoço */}
      <path
        d="M94 196 C96 172 106 156 114 144 C98 148 82 148 70 140 C56 132 54 114 64 102 C76 86 94 72 110 64 C150 58 180 86 182 124 C184 152 172 176 164 196 Z"
        fill="#9a6440" stroke="#2a1810" stroke-width="4" stroke-linejoin="round"
      />
      <path d="M150 92 C166 112 170 144 160 182 C170 160 174 134 168 110 Z" fill="#7d4f31" opacity=".55" />
      {/* focinho */}
      <path d="M56 116 C56 104 66 98 78 100 C90 104 94 120 88 134 C80 144 62 142 58 132 Z" fill="#ecd6b8" />
      <ellipse cx="68" cy="113" rx="3.2" ry="2.4" fill="#2a1810" />
      {/* crina */}
      <path d="M118 60 C140 52 170 66 178 96 C166 84 150 80 140 84 C150 96 160 110 162 128 C150 112 138 104 128 100 Z" fill="#3b2416" />
      <path d="M126 64 C146 60 164 70 172 88" stroke="#5a3a26" stroke-width="3" fill="none" stroke-linecap="round" />
      {/* boca */}
      <g class="hans__boca">
        <path class="hans__boca-fechada" d="M64 132 Q72 136 82 132" stroke="#2a1810" stroke-width="3.5" fill="none" stroke-linecap="round" />
        <ellipse class="hans__boca-aberta" cx="73" cy="133" rx="7" ry="4.5" fill="#4a1c14" />
      </g>
      {/* olho, pálpebra e sobrancelha */}
      <g class="hans__olho">
        <ellipse cx="110" cy="100" rx="7.5" ry="8.5" fill="#fff" />
        <circle class="hans__pupila" cx="107.5" cy="101" r="4.6" fill="#2a1810" />
        <circle cx="106" cy="99" r="1.4" fill="#fff" />
      </g>
      <rect class="hans__palpebra" x="100" y="90" width="20" height="20" rx="6" fill="#9a6440" />
      <path class="hans__sobrancelha" d="M98 86 q12 -8 24 -2" stroke="#2a1810" stroke-width="4" fill="none" stroke-linecap="round" />
    </svg>
  );
}
