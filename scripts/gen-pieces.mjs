// Gera os conjuntos de peças ORIGINAIS do Xadrez Tutor (lume, cristal) em public/pieces/<set>/.
// Silhuetas desenhadas do zero com formas simples (sem copiar arte de terceiros).
// Uso: node scripts/gen-pieces.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pieces');

// Silhuetas em viewBox 45x45. Cada uma é uma lista de elementos SVG (sem estilo).
const BASE = '<path d="M11 40.5c0-2.2 1.6-3.8 3.6-3.8h15.8c2 0 3.6 1.6 3.6 3.8z"/>';
const SHAPES = {
  P: '<circle cx="22.5" cy="14.5" r="5.6"/><path d="M19 21h7c.4 3 2.4 6 5 9 1 1.2 1.6 3.4 1.6 6.7H12.4c0-3.3.6-5.5 1.6-6.7 2.6-3 4.6-6 5-9z"/>' + BASE,
  R: '<path d="M13 9h5v3.2h3V9h3v3.2h3V9h5v8.4l-3 2.6 1 15.6H15l1-15.6-3-2.6z"/><path d="M11.5 36.2h22v4.3h-22z"/>',
  N: '<path d="M13.4 36.7c-.4-6.4 2.6-10.4 6.6-13.4-3 .2-5.6 1.6-8.2 4.6l-2.6-2.6c1.6-5 5.2-9.4 10.4-12l1-5.2 3.6 3.4c6.2 1.6 10.4 7 10.4 15.4 0 3.4-.4 6.2-.2 9.8z"/><circle cx="19.6" cy="14.8" r="1.5" class="eye"/>' + '<path d="M11 40.5c0-2.2 1.6-3.8 3.6-3.8h15.8c2 0 3.6 1.6 3.6 3.8z"/>',
  B: '<circle cx="22.5" cy="7.4" r="2.8"/><path d="M22.5 10.2c5.4 3.6 8 8 8 12.6 0 3-1.4 5.2-3.4 6.8l1.6 7.1H16.3l1.6-7.1c-2-1.6-3.4-3.8-3.4-6.8 0-4.6 2.6-9 8-12.6z"/><path d="M22.5 13.8v7M19.2 17.3h6.6" class="cut"/>' + BASE,
  Q: '<circle cx="9.5" cy="12.2" r="2.4"/><circle cx="17" cy="8.6" r="2.4"/><circle cx="28" cy="8.6" r="2.4"/><circle cx="35.5" cy="12.2" r="2.4"/><path d="M9.8 14.6l5.6 13.6 4.4-12 2.7-3.4 2.7 3.4 4.4 12 5.6-13.6 1.4 21.9H8.4z"/><path d="M11 36.4h23v4.1H11z"/>',
  K: '<path d="M20.6 3.6h3.8v3.6h3.6v3.8h-3.6v3.6h-3.8V11H17V7.2h3.6z"/><path d="M12.4 36.7c0-6.2 1.2-9.2 4-12.2-2.6-1.4-4-3.6-4-6.2 0-3.4 3-5.8 6.8-5.8h6.6c3.8 0 6.8 2.4 6.8 5.8 0 2.6-1.4 4.8-4 6.2 2.8 3 4 6 4 12.2z"/>' + BASE,
};

const SETS = {
  // lume: chapado, contorno escuro fino e brilho suave no topo
  lume: {
    defs: (c) => `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${c === 'w' ? 0.55 : 0.22}"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${c === 'w' ? 0.12 : 0.3}"/></linearGradient>`,
    fill: (c) => (c === 'w' ? '#f6f1e6' : '#3b4252'),
    stroke: (c) => (c === 'w' ? '#2a2f3a' : '#0f1218'),
    sw: 1.2,
    over: true,
  },
  // cristal: preenchimento em degradê frio/quente, traço claro por dentro
  cristal: {
    defs: (c) => c === 'w'
      ? '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9d3e6"/></linearGradient>'
      : '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b5a78"/><stop offset="1" stop-color="#151a29"/></linearGradient>',
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#5b7a96' : '#aebfdc'),
    sw: 1,
    over: false,
  },
};

for (const [name, s] of Object.entries(SETS)) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  for (const c of ['w', 'b']) {
    for (const [letter, shape] of Object.entries(SHAPES)) {
      const eye = c === 'w' ? '#2a2f3a' : '#e8edf5';
      const fx = s.over ? '<g fill="url(#g)" stroke="none">' + shape + '</g>' : '';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="45" height="45">`
        + `<defs>${s.defs(c)}<style>.eye{fill:${eye};stroke:none}.cut{fill:none;stroke:${s.stroke(c)};stroke-width:1.4;stroke-linecap:round}</style></defs>`
        + `<ellipse cx="22.5" cy="43" rx="15" ry="1.5" fill="#000" opacity="0.18"/>`
        + `<g transform="translate(22.5 42) scale(1.05) translate(-22.5 -42)"><g fill="${s.fill(c)}" stroke="${s.stroke(c)}" stroke-width="${s.sw}" stroke-linejoin="round">${shape}</g>${fx}</g></svg>`;
      writeFileSync(join(dir, `${c}${letter}.svg`), svg);
    }
  }
}
console.log('ok');
