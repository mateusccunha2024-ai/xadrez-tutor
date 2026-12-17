// Gera os conjuntos de peças ORIGINAIS do Metchess (lume, cristal, rubi, ouro, neon, pixel) em public/pieces/<set>/.
// Silhuetas desenhadas do zero com formas simples (sem copiar arte de terceiros).
// Uso: node scripts/gen-pieces.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pieces');

// Silhuetas em viewBox 45x45 (redesenho de 12/2026: proporções de Staunton, corpos afinando até um colar e
// pedestal em dois degraus iguais para todas). Cada uma é uma lista de elementos SVG (sem estilo).
const BASE = '<path d="M13.4 35h18.2c1 0 1.8.8 1.8 1.8V38.2H11.6v-1.4c0-1 .8-1.8 1.8-1.8z"/><path d="M9.8 41.6v-1.4c0-1.1.9-2 2-2h21.4c1.1 0 2 .9 2 2v1.6z"/>';
const colar = (y, x0, x1) => `<rect x="${x0}" y="${y}" width="${(x1 - x0).toFixed(1)}" height="2.4" rx="1.2"/>`;
const corpo = (y, topo, pe) => `<path d="M${22.5 - topo} ${y}C${22.3 - topo} ${y + 4} ${20.4 - pe * 0.6} ${y + 7.4} ${22.5 - pe} 35H${22.5 + pe}C${24.6 + pe * 0.6} ${y + 7.4} ${22.7 + topo} ${y + 4} ${22.5 + topo} ${y}z"/>`;
const SHAPES = {
  P: '<rect x="20.4" y="19.6" width="4.2" height="4" rx="1"/><circle cx="22.5" cy="16.4" r="5.2"/>' + corpo(24.6, 2.9, 7.4) + colar(22.4, 16.6, 28.4) + BASE,
  R: '<path d="M16.4 34.6l1-14h10.2l1 14z"/><path d="M13.6 8.6h4.2v3.2h2.9V8.6h3.6v3.2h2.9V8.6h4.2v8.2c0 1.3-1 2.2-2.2 2.2H15.8c-1.2 0-2.2-.9-2.2-2.2z"/><path d="M15 15.2h15" class="cut"/>' + colar(19, 15.4, 29.6) + BASE,
  N: '<path d="M30.2 35c.8-5 2.2-9.6 1.9-15.2C31.7 13.8 28.6 9.6 24.2 8.2L22.8 4.6l-2.6 3.2c-3.6 1-6.2 3.8-8 7.6l-2.9 5.2c-.8 1.5-.2 3.1 1.5 3.3l2.8.1c1.3 0 2.2-.6 3.2-1.4 1.6-1.2 3.4-1.2 4.2.2.6 1.1-.6 3-2.2 5-1.6 2-2.6 4.4-2.9 7.6z"/><path d="M26.6 10.8c3.2 3.4 4 9.2 2.8 15" class="cut"/><circle cx="17.6" cy="13.4" r="1.25" class="eye"/><circle cx="11.6" cy="20.2" r=".7" class="eye"/>' + BASE,
  B: '<circle cx="22.5" cy="5.6" r="2.2"/><path d="M22.5 7.8c5 3.2 7.4 7.2 7.4 11.6 0 3-1.4 5-3.4 6H18.5c-2-1-3.4-3-3.4-6 0-4.4 2.4-8.4 7.4-11.6z"/><path d="M25.8 12.6l-4.4 6.6" class="cut"/>' + corpo(27.8, 3.3, 7) + colar(25.4, 15.6, 29.4) + BASE,
  Q: '<path d="M12.4 13.8L16 23l1.6-11.4 2.8 10 2.1-11.6 2.1 11.6 2.8-10L29 23l3.6-9.2-2.6 11.8H15z"/><circle cx="12.4" cy="12.4" r="1.9"/><circle cx="17.6" cy="10.2" r="1.9"/><circle cx="22.5" cy="8.6" r="1.9"/><circle cx="27.4" cy="10.2" r="1.9"/><circle cx="32.6" cy="12.4" r="1.9"/>' + corpo(28, 4.1, 7.9) + colar(25.6, 14.6, 30.4) + BASE,
  K: '<path d="M21.4 2.6h2.2v2h2.2v2.2h-2.2v3h-2.2v-3h-2.2V4.6h2.2z"/><rect x="21" y="9.4" width="3" height="2.6" rx=".6"/><path d="M16.6 21.6L15 13.8c4.8-2.4 10.2-2.4 15 0l-1.6 7.8z"/><path d="M15.9 17.2c4.4-1.4 8.8-1.4 13.2 0" class="cut"/>' + corpo(24, 4.3, 8.1) + colar(21.6, 14.6, 30.4) + BASE,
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
  // rubi: brancas em rosa perolado, pretas em vermelho vinho
  rubi: {
    defs: (c) => c === 'w'
      ? '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf8"/><stop offset="1" stop-color="#f4c7c9"/></linearGradient>'
      : '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8203c"/><stop offset="1" stop-color="#4a0614"/></linearGradient>',
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#7a1426' : '#21030a'),
    sw: 1.3,
    over: false,
  },
  // ouro: ouro contra obsidiana com filete dourado
  ouro: {
    defs: (c) => c === 'w'
      ? '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b8"/><stop offset="0.5" stop-color="#e9bd4a"/><stop offset="1" stop-color="#b9861c"/></linearGradient>'
      : '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#565a66"/><stop offset="0.5" stop-color="#23252d"/><stop offset="1" stop-color="#0b0c10"/></linearGradient>',
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#4d3405' : '#d9ab45'),
    sw: 1.1,
    over: false,
  },
  // neon: miolo escuro ou claro com contorno luminoso
  neon: {
    defs: () => '',
    fill: (c) => (c === 'w' ? '#e9fdff' : '#1a0b2e'),
    stroke: (c) => (c === 'w' ? '#0891b2' : '#ff4fd8'),
    sw: 1.8,
    over: false,
  },
  // contorno: traço grosso, miolo liso
  contorno: {
    defs: () => '',
    fill: (c) => (c === 'w' ? '#ffffff' : '#222428'),
    stroke: (c) => (c === 'w' ? '#111111' : '#ffffff'),
    sw: 2,
    over: false,
  },
  // plano: chapado sem contorno marcado
  plano: {
    defs: () => '',
    fill: (c) => (c === 'w' ? '#fbfaf5' : '#4b4f58'),
    stroke: (c) => (c === 'w' ? '#5f5c54' : '#1f2228'),
    sw: 1,
    over: false,
  },
  // geada: azul-gelo
  geada: {
    defs: (c) => (c === 'w' ? '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9fd6f2"/></linearGradient>' : '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8fc4"/><stop offset="1" stop-color="#163a63"/></linearGradient>'),
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#2f6e99' : '#0b223d'),
    sw: 1.1,
    over: false,
  },
  // brilho: volume de bolinha, com reflexo no alto
  brilho: {
    defs: (c) => (c === 'w' ? '<radialGradient id="f" cx="0.35" cy="0.25" r="0.85"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#e7e9ee"/><stop offset="1" stop-color="#9aa1ad"/></radialGradient>' : '<radialGradient id="f" cx="0.35" cy="0.25" r="0.85"><stop offset="0" stop-color="#aeb6c8"/><stop offset="0.45" stop-color="#39404f"/><stop offset="1" stop-color="#07080b"/></radialGradient>'),
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#4c525e' : '#000000'),
    sw: 0.8,
    over: false,
  },
  // bronze: ouro claro contra bronze escuro
  bronze: {
    defs: (c) => (c === 'w' ? '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#c1882b"/></linearGradient>' : '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b87a48"/><stop offset="1" stop-color="#4a240f"/></linearGradient>'),
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#5a3a08' : '#1f0d04'),
    sw: 1.1,
    over: false,
  },
  // entalhe: madeira clara contra madeira escura
  entalhe: {
    defs: (c) => (c === 'w' ? '<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d9a8"/><stop offset="1" stop-color="#c99255"/></linearGradient>' : '<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c5530"/><stop offset="1" stop-color="#3d200f"/></linearGradient>'),
    fill: () => 'url(#f)',
    stroke: (c) => (c === 'w' ? '#5b3514' : '#1c0c03'),
    sw: 1.3,
    over: false,
  },
};

// pixel: peças de 8 bits desenhadas numa grade; o contorno é calculado.
const PIXEL = {
  P: ['', '', '', '.....###.....', '....#####....', '....#####....', '.....###.....', '...#######...', '.....###.....', '.....###.....', '....#####....', '...#######...', '..#########..', '..#########..'],
  R: ['', '..##.###.##..', '..##.###.##..', '..#########..', '...#######...', '....#####....', '....#####....', '....#####....', '....#####....', '....#####....', '...#######...', '..#########..', '.###########.', '.###########.'],
  N: ['', '.....#.#.....', '....#####....', '...######.#..', '..##o#####...', '.#########...', '###########..', '####..#####..', '.##..######..', '....######...', '...#######...', '..#########..', '.###########.', '.###########.'],
  B: ['......#......', '.....###.....', '......#......', '.....##o.....', '....##o##....', '...##o####...', '...#######...', '....#####....', '.....###.....', '...#######...', '.....###.....', '....#####....', '..#########..', '.###########.'],
  Q: ['.#....#....#.', '###..###..###', '.#....#....#.', '.##..###..##.', '.###.###.###.', '..#########..', '..#########..', '...#######...', '....#####....', '....#####....', '...#######...', '..#########..', '.###########.', '.###########.'],
  K: ['......#......', '....#####....', '......#......', '.###..#..###.', '#############', '#############', '.###########.', '..#########..', '...#######...', '....#####....', '...#######...', '..#########..', '.###########.', '.###########.'],
};
function pixel(letter, c) {
  const g = PIXEL[letter];
  const cheio = (x, y) => (g[y]?.[x] ?? '.') === '#';
  const d = { fill: '', borda: '', luz: '' };
  for (let y = -1; y <= g.length; y++) for (let x = -1; x <= 13; x++) {
    const q = `M${(6.3 + x * 2.5).toFixed(1)} ${(6 + y * 2.5).toFixed(1)}h2.5v2.5h-2.5z`;
    if (cheio(x, y)) d[!cheio(x - 1, y) ? 'luz' : 'fill'] += q;
    else if (g[y]?.[x] === 'o' || [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => cheio(x + i, y + j)))) d.borda += q;
  }
  const [fill, borda, luz] = c === 'w' ? ['#f4f1e8', '#262a36', '#ffffff'] : ['#4a5170', '#10121a', '#8089b3'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="45" height="45" shape-rendering="crispEdges"><path fill="${borda}" d="${d.borda}"/><path fill="${fill}" d="${d.fill}"/><path fill="${luz}" d="${d.luz}"/></svg>`;
}
mkdirSync(join(root, 'pixel'), { recursive: true });
for (const c of ['w', 'b']) for (const l of Object.keys(PIXEL)) writeFileSync(join(root, 'pixel', `${c}${l}.svg`), pixel(l, c));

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
