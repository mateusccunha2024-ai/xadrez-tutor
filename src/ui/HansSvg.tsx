// Clever Hans: ilustração do professor de jaqueta (public/brand/clever-hans.webp, 1313x1198) dentro de um
// SVG 256x256, a mesma caixa dos acessórios. A imagem ocupa a largura toda e encosta embaixo (y 22..256):
// olhos em ~(111,95) e (143,95), boca em ~(127,124), gola da camiseta em ~y 170.
// Por cima vão só pálpebras (piscar por timer) e a boca aberta (só ao falar), animadas pelo mascot.css.

const PALPEBRA = '#c98660';

export function HansSvg() {
  return (
    <svg class="hans" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <circle cx="128" cy="128" r="128" fill="#141218" />
      <image href={`${import.meta.env.BASE_URL}brand/clever-hans.webp`} x="0" y="22.4" width="256" height="233.6" />
      <g class="hans__boca">
        <ellipse class="hans__boca-aberta" cx="127" cy="125" rx="7" ry="3.6" fill="#3a1410" />
      </g>
      <rect class="hans__palpebra" x="104" y="91" width="15" height="8" rx="4" fill={PALPEBRA} />
      <rect class="hans__palpebra" x="136" y="91" width="15" height="8" rx="4" fill={PALPEBRA} />
    </svg>
  );
}
