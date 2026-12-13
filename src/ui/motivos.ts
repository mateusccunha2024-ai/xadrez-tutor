// Motivos das coleções históricas: cada um é um ladrilho SVG leve (sem filtros nem ruído, pensado para o J6).
import type { Motivo } from '../../server/src/economia/historia';

/** Desenho num ladrilho de 20x20. */
function tile(m: Motivo, c: string): string {
  const l = (d: string, w = 1.2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  switch (m) {
    case 'riscas': return `<path d="M0 0h7v20H0z" fill="${c}"/>`;
    case 'pontos': return `<circle cx="5" cy="5" r="2" fill="${c}"/><circle cx="15" cy="15" r="2" fill="${c}"/>`;
    case 'losangos': return l('M10 1L19 10 10 19 1 10Z');
    case 'arcos': return l('M2 20V11a8 8 0 0 1 16 0v9M6 20v-8a4 4 0 0 1 8 0v8');
    case 'ondas': return l('M0 6q5-5 10 0t10 0M0 16q5-5 10 0t10 0');
    case 'estrelas': return `<path d="M7 2l1.4 3.6L12 7l-3.6 1.4L7 12l-1.4-3.6L2 7l3.6-1.4z" fill="${c}"/><circle cx="15" cy="15" r="1.4" fill="${c}"/>`;
    case 'grade': return l('M0 .5H20M.5 0V20', 1);
    case 'veios': return l('M-2 6C4 2 8 12 14 8s6 2 8 0M2 22C6 16 12 18 14 14', 0.8);
    case 'raios': return l('M10 10V0M10 10l7-7M10 10h10M10 10l7 7M10 10v10M10 10l-7 7M10 10H0M10 10L3 3', 0.8);
    case 'folhas': return `<path d="M5 2q6 4 0 10q-6-6 0-10zM15 10q6 4 0 10q-6-6 0-10z" fill="${c}"/>`;
    case 'quadros': return `<path d="M0 0h10v10H0zM10 10h10v10H10z" fill="${c}"/>`;
    case 'aneis': return `<g fill="none" stroke="${c}"><circle cx="10" cy="10" r="3"/><circle cx="10" cy="10" r="8"/></g>`;
    case 'escamas': return l('M0 10a10 10 0 0 0 20 0M-10 20a10 10 0 0 0 20 0M10 20a10 10 0 0 0 20 0');
    case 'circuito': return l('M0 5h7l4 4h9M5 20v-6l4-3') + `<circle cx="7" cy="5" r="1.6" fill="${c}"/><circle cx="9" cy="11" r="1.6" fill="${c}"/>`;
    case 'ladrilho': return l('M10 0L20 10 10 20 0 10Z', 0.8) + `<path d="M10 7l3 3-3 3-3-3z" fill="${c}"/>`;
    case 'colunas': return `<path d="M3 3h6v2H8v12h1v2H3v-2h1V5H3z" fill="${c}"/>`;
  }
}

/** Para o tabuleiro (viewBox 8x8): um ladrilho por casa. */
export const padrao8 = (m: Motivo, cor: string): string =>
  `<pattern id="p" width="1" height="1" patternUnits="userSpaceOnUse"><g transform="scale(.05)" opacity=".26">${tile(m, cor)}</g></pattern>`;

/** Para o plano de fundo (viewBox 360x720). */
export const padraoFundo = (m: Motivo, cor: string): string =>
  `<pattern id="m" width="60" height="60" patternUnits="userSpaceOnUse"><g transform="scale(3)" opacity=".2">${tile(m, cor)}</g></pattern>`;
