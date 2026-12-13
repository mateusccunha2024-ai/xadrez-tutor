// Clever Hans: professor de cabelo castanho, cavanhaque e jaqueta de couro (ilustração plana em SVG,
// caixa 256x256, a mesma dos acessórios). Cabelo e roupa são trocáveis (slots `cabelo` e `roupa`).
// As partes que se mexem têm classes próprias; o CSS (mascot.css) as anima conforme data-estado e
// data-pisca do Mascot. O piscar é disparado por timer (transição curta), nunca por animação infinita
// em filhos de SVG, que custaria um quadro por frame no Android antigo.

const PELE = '#e0a27a';
const PELE_SOMBRA = '#c98a62';
const PELE_ESCURA = '#a86b47';
const BARBA = '#4a2c1c';

/** Cabelos. `tras` = camada atrás da cabeça (só o longo usa). Sem id = topete castanho padrão. */
function Cabelo({ id, tras }: { id?: string; tras?: boolean }) {
  if (tras) {
    return id === 'cabelo-longo'
      ? <path d="M84 92 C84 52 172 52 172 92 L180 176 Q170 186 160 170 L96 170 Q86 186 76 176 Z" fill="#3a2216" />
      : null;
  }
  switch (id) {
    case 'cabelo-raspado':
      return <path d="M88 98 C86 60 170 60 168 98 C160 80 148 72 128 72 C108 72 96 80 88 98 Z" fill="#3a2216" opacity=".75" />;
    case 'cabelo-cacheado':
      return (
        <g fill="#2e1b12">
          {[[90, 92, 12], [96, 72, 14], [112, 57, 15], [130, 52, 16], [148, 57, 15], [162, 72, 14], [167, 92, 12], [104, 68, 12], [152, 68, 12]].map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}
          {[[100, 64], [122, 50], [142, 52], [160, 66]].map(([x, y]) => <circle key={`l${x}`} cx={x} cy={y} r="4" fill="#4a2c1c" />)}
        </g>
      );
    case 'cabelo-coque':
      return (
        <g fill="#3a2216">
          <circle cx="128" cy="40" r="15" />
          <path d="M88 100 C86 64 106 52 128 52 C150 52 170 64 168 100 C160 80 146 70 128 70 C110 70 96 80 88 100 Z" />
          <path d="M104 58 Q128 48 152 58" stroke="#5a3a26" stroke-width="2.5" fill="none" />
        </g>
      );
    case 'cabelo-moicano':
      return (
        <g>
          <path d="M88 98 C86 60 170 60 168 98 C160 80 148 72 128 72 C108 72 96 80 88 98 Z" fill="#3a2216" opacity=".6" />
          <path d="M114 74 L108 38 L120 48 L128 26 L136 48 L148 38 L142 74 Z" fill="#b8322a" />
          <path d="M128 30 L132 50 M120 50 L122 66" stroke="#e05a4a" stroke-width="2" />
        </g>
      );
    case 'cabelo-longo':
      return (
        <g fill="#3a2216">
          <path d="M84 110 C78 66 100 46 128 46 C156 46 178 66 172 110 C166 86 152 72 134 70 C120 76 102 84 84 110 Z" />
          <path d="M100 62 Q120 54 140 58" stroke="#5a3a26" stroke-width="2.5" fill="none" />
        </g>
      );
    case 'cabelo-grisalho':
      return (
        <g>
          <path d="M86 102 C80 66 98 46 128 46 C158 46 176 66 170 102 C164 84 156 74 144 70 C128 76 108 74 96 72 C92 80 88 90 86 102 Z" fill="#8e8e94" />
          <path d="M98 60 Q124 48 154 58 M104 66 Q128 58 150 64" stroke="#c8c8cc" stroke-width="2.5" fill="none" stroke-linecap="round" />
        </g>
      );
    default:
      return (
        <g>
          <path d="M84 106 C78 70 92 46 120 42 C150 36 176 54 174 86 L172 106 C168 90 160 80 148 76 C132 82 110 82 98 78 C92 86 88 96 84 106 Z" fill={BARBA} />
          <path d="M94 74 Q92 50 112 44 Q110 32 128 30 Q146 26 154 38 Q170 38 172 56 Q176 68 168 80 Q132 64 94 74 Z" fill={BARBA} />
          <path d="M104 58 Q112 44 128 40 M120 54 Q134 40 152 44 M140 58 Q154 50 166 60" stroke="#6b4430" stroke-width="3" fill="none" stroke-linecap="round" />
        </g>
      );
  }
}

/** Roupas. Sem id = jaqueta de couro preta com camiseta preta (padrão). */
function Roupa({ id }: { id?: string }) {
  switch (id) {
    case 'roupa-terno':
      return (
        <g>
          <path d="M20 256 C24 212 54 190 128 182 C202 190 232 212 236 256 Z" fill="#2b2f3a" />
          <path d="M106 180 L128 228 L150 180 Z" fill="#f2f2f2" />
          <path d="M124 190 h8 l4 38 l-8 12 l-8 -12 z" fill="#8e1b2e" />
          <path d="M100 180 L84 196 L112 240 L118 218 Z M156 180 L172 196 L144 240 L138 218 Z" fill="#3a3f4d" />
          <circle cx="128" cy="248" r="2.5" fill="#c9a24a" />
        </g>
      );
    case 'roupa-moletom':
      return (
        <g>
          <path d="M22 256 C26 212 58 188 104 180 Q128 196 152 180 C198 188 230 212 234 256 Z" fill="#4a6fa5" />
          <path d="M90 176 Q128 160 166 176 Q160 198 128 200 Q96 198 90 176 Z" fill="#3a5a8a" />
          <path d="M116 200 v30 M140 200 v30" stroke="#e8e8e8" stroke-width="3" stroke-linecap="round" />
          <path d="M96 236 h64 v20 h-64 z" fill="#3f6296" />
        </g>
      );
    case 'roupa-xadrez':
      return (
        <g>
          <defs>
            <pattern id="hans-xadrez" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#f2ede4" /><rect width="8" height="8" fill="#2a1810" /><rect x="8" y="8" width="8" height="8" fill="#2a1810" />
            </pattern>
          </defs>
          <path d="M22 256 C26 212 58 188 128 182 C198 188 230 212 234 256 Z" fill="url(#hans-xadrez)" />
          <path d="M104 178 L128 200 L152 178 L160 192 L128 210 L96 192 Z" fill="#f2ede4" stroke="#2a1810" stroke-width="2" />
        </g>
      );
    case 'roupa-jeans':
      return (
        <g>
          <path d="M96 178 Q128 200 160 178 L176 256 H80 Z" fill="#f2f2f2" />
          <path d="M20 256 C24 214 50 192 96 178 L108 196 L118 256 Z M236 256 C232 214 206 192 160 178 L148 196 L138 256 Z" fill="#3e5f8a" />
          <path d="M96 178 L84 168 L74 196 L104 204 Z M160 178 L172 168 L182 196 L152 204 Z" fill="#33507a" />
          <path d="M50 214 L98 214 M158 214 L206 214" stroke="#c9a24a" stroke-width="1.5" stroke-dasharray="3 3" />
        </g>
      );
    case 'roupa-colete':
      return (
        <g>
          <path d="M20 256 C24 212 54 190 128 182 C202 190 232 212 236 256 Z" fill="#f2f2f2" />
          <path d="M76 256 L84 196 L112 186 L128 232 L144 186 L172 196 L180 256 Z" fill="#2a2a30" />
          <path d="M112 186 L128 200 L144 186" stroke="#c9c9c9" stroke-width="2" fill="none" />
          {[236, 248].map((y) => <circle key={y} cx="128" cy={y} r="2.5" fill="#c9a24a" />)}
        </g>
      );
    case 'roupa-esporte':
      return (
        <g>
          <path d="M20 256 C24 212 54 190 104 180 Q128 192 152 180 C202 190 232 212 236 256 Z" fill="#1f7a4d" />
          <path d="M34 228 C46 206 70 194 100 186 M222 228 C210 206 186 194 156 186" stroke="#f2f2f2" stroke-width="5" fill="none" />
          <path d="M104 180 L128 190 L152 180 L150 172 L106 172 Z" fill="#176640" />
          <path d="M128 190 v66" stroke="#d9d9d9" stroke-width="2" stroke-dasharray="2 2" />
        </g>
      );
    default:
      return (
        <g>
          <path d="M96 178 Q128 200 160 178 L176 256 H80 Z" fill="#121214" />
          <path d="M20 256 C24 214 50 192 96 178 L108 196 L118 256 Z M236 256 C232 214 206 192 160 178 L148 196 L138 256 Z" fill="#26201f" />
          <path d="M96 178 L84 168 L74 196 L104 204 Z M160 178 L172 168 L182 196 L152 204 Z" fill="#1a1515" />
          <path d="M40 220 C52 204 70 196 90 190 M216 220 C204 204 186 196 166 190" stroke="#3d3433" stroke-width="3" fill="none" stroke-linecap="round" />
          <path d="M116 204 V256 M140 204 V256" stroke="#8a7a6a" stroke-width="2" stroke-dasharray="2 2" />
          <circle cx="82" cy="190" r="3" fill="#9a8f86" />
        </g>
      );
  }
}

export function HansSvg({ cabelo, roupa }: { cabelo?: string; roupa?: string }) {
  return (
    <svg class="hans" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <circle cx="128" cy="128" r="128" fill="#16141a" />
      <Cabelo id={cabelo} tras />
      {/* pescoço e orelhas */}
      <path d="M110 140 L110 182 Q128 194 146 182 L146 140 Z" fill={PELE_SOMBRA} />
      <ellipse cx="87" cy="112" rx="7" ry="12" fill="#d4936b" />
      <ellipse cx="169" cy="112" rx="7" ry="12" fill="#d4936b" />
      <Roupa id={roupa} />
      {/* rosto, sombra lateral e barba por fazer */}
      <path d="M86 98 C86 60 170 60 170 98 L170 124 C168 148 150 166 128 168 C106 166 88 148 86 124 Z" fill={PELE} />
      <path d="M150 74 C166 84 170 104 166 128 C162 148 150 158 136 162 C152 146 160 112 150 74 Z" fill={PELE_SOMBRA} opacity=".6" />
      <path d="M88 122 C90 148 106 166 128 168 C150 166 166 148 168 122 C162 144 148 158 128 160 C108 158 94 144 88 122 Z" fill={BARBA} opacity=".45" />
      {/* bigode e cavanhaque */}
      <path d="M110 139 Q118 130 128 133 Q138 130 146 139 Q137 135 128 137 Q119 135 110 139 Z" fill={BARBA} />
      <path d="M110 138 Q110 152 120 162 Q128 168 136 162 Q146 152 146 138 Q143 150 137 153 L136 149 Q128 153 120 149 L119 153 Q113 150 110 138 Z" fill={BARBA} />
      {/* nariz */}
      <path d="M128 106 L123 126 Q128 130 134 127" stroke="#b9785a" stroke-width="2.5" fill="none" stroke-linecap="round" />
      {/* boca */}
      <g class="hans__boca">
        <path class="hans__boca-fechada" d="M117 143 Q128 148 139 143" stroke="#8e4b3a" stroke-width="3" fill="none" stroke-linecap="round" />
        <ellipse class="hans__boca-aberta" cx="128" cy="145" rx="7" ry="4.5" fill="#3a1410" />
      </g>
      {/* olhos */}
      <g class="hans__olho">
        <ellipse cx="111" cy="106" rx="7.5" ry="3.8" fill="#f4ece6" />
        <ellipse cx="145" cy="106" rx="7.5" ry="3.8" fill="#f4ece6" />
        <g class="hans__pupila">
          <circle cx="111" cy="106" r="3.4" fill="#6b4428" /><circle cx="111" cy="106" r="1.5" fill="#140c08" />
          <circle cx="145" cy="106" r="3.4" fill="#6b4428" /><circle cx="145" cy="106" r="1.5" fill="#140c08" />
        </g>
      </g>
      <rect class="hans__palpebra" x="102" y="100" width="18" height="12" rx="5" fill={PELE} />
      <rect class="hans__palpebra" x="136" y="100" width="18" height="12" rx="5" fill={PELE} />
      <path d="M103 104 Q111 100 119 104 M137 104 Q145 100 153 104" stroke="#2a1810" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M104 99 Q111 96 118 99 M138 99 Q145 96 152 99" stroke={PELE_ESCURA} stroke-width="1.2" fill="none" />
      <path class="hans__sobrancelha" d="M99 96 Q110 91 122 95 M134 95 Q146 91 157 96" stroke="#3a2216" stroke-width="6" fill="none" stroke-linecap="round" />
      <Cabelo id={cabelo} />
    </svg>
  );
}
