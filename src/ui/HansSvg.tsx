// Clever Hans, visual "detetive noturno": mordomo-detetive sombrio e calculista (desenho original em SVG,
// caixa 256x256, a mesma dos acessórios). Paleta grafite, preto azulado, cinza-aço e âmbar.
// As partes que se mexem têm classes próprias; o CSS (mascot.css) as anima conforme data-estado e
// data-pisca/data-orelha do Mascot. Piscar e orelha são disparados por timer (transição curta), nunca
// por animação infinita em filhos de SVG, que custaria um quadro por frame no Android antigo.

/** `monoculo` = desenha o monóculo âmbar (some quando o aluno equipa um acessório de rosto). */
export function HansSvg({ monoculo = true }: { monoculo?: boolean }) {
  return (
    <svg class="hans" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <circle cx="128" cy="128" r="128" fill="#0e131b" />
      <circle cx="198" cy="58" r="22" fill="#2a3240" />
      {/* sobretudo de gola alta, colete e alfinete âmbar */}
      <path d="M30 256 C34 206 70 182 128 180 C186 182 222 206 226 256 Z" fill="#1b2029" />
      <path d="M78 196 L104 150 L122 196 L100 256 L60 256 Z M178 196 L152 150 L134 196 L156 256 L196 256 Z" fill="#262d38" />
      <path d="M112 188 L128 222 L144 188 Z" fill="#3a4250" />
      <path d="M122 196 l6 6 6 -6 -6 18 z" fill="#d49a2a" />
      {/* orelha de trás e orelha da frente */}
      <path d="M118 66 L126 40 L138 62 Z" fill="#2a2f38" />
      <g class="hans__orelha">
        <path d="M102 70 L106 34 L128 60 Z" fill="#3a404b" stroke="#07090d" stroke-width="4" stroke-linejoin="round" />
        <path d="M108 62 L109 46 L119 59 Z" fill="#555c68" />
      </g>
      {/* cabeça, pescoço e meia-sombra */}
      <path
        d="M94 196 C96 172 106 156 114 144 C98 148 82 148 70 140 C56 132 54 114 64 102 C76 86 94 72 110 64 C150 58 180 86 182 124 C184 152 172 176 164 196 Z"
        fill="#3a404b" stroke="#07090d" stroke-width="4" stroke-linejoin="round"
      />
      <path d="M128 64 C150 60 180 86 182 124 C184 152 172 176 164 196 L120 196 C130 160 140 120 128 64 Z" fill="#22262e" opacity=".75" />
      {/* focinho cinza-aço */}
      <path d="M56 116 C56 104 66 98 78 100 C90 104 94 120 88 134 C80 144 62 142 58 132 Z" fill="#8a929e" />
      <ellipse cx="68" cy="113" rx="3.2" ry="2.4" fill="#07090d" />
      {/* crina */}
      <path d="M118 60 C140 52 170 66 178 96 C166 84 150 80 140 84 C150 96 160 110 162 128 C150 112 138 104 128 100 Z" fill="#07090d" />
      <path d="M126 64 C146 60 164 70 172 88" stroke="#2a3240" stroke-width="3" fill="none" stroke-linecap="round" />
      {/* boca: sorriso de canto */}
      <g class="hans__boca">
        <path class="hans__boca-fechada" d="M64 132 Q74 134 84 128" stroke="#07090d" stroke-width="3.5" fill="none" stroke-linecap="round" />
        <ellipse class="hans__boca-aberta" cx="73" cy="133" rx="7" ry="4.5" fill="#1a0e0a" />
      </g>
      {/* olho estreito âmbar, pálpebra e sobrancelha pesada */}
      <g class="hans__olho">
        <ellipse cx="110" cy="101" rx="7.5" ry="4.5" fill="#f2c14e" />
        <circle class="hans__pupila" cx="108" cy="101" r="3" fill="#07090d" />
      </g>
      <rect class="hans__palpebra" x="100" y="94" width="20" height="14" rx="5" fill="#3a404b" />
      <path class="hans__sobrancelha" d="M98 92 L122 97" stroke="#07090d" stroke-width="5" stroke-linecap="round" />
      {monoculo && (
        <g class="hans__monoculo">
          <circle cx="110" cy="101" r="13" fill="none" stroke="#d49a2a" stroke-width="3" />
          <path d="M104 93 l5 -2" stroke="#f7dc9a" stroke-width="2" stroke-linecap="round" />
          <path d="M120 110 q10 22 0 46" stroke="#d49a2a" stroke-width="2" fill="none" />
        </g>
      )}
    </svg>
  );
}
