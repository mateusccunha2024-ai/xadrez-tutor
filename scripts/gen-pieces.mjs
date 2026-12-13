// Gera os conjuntos de peças ORIGINAIS do Metchess (lume, cristal, rubi, ouro, neon, pixel) em public/pieces/<set>/.
// Silhuetas desenhadas do zero com formas simples (sem copiar arte de terceiros).
// Uso: node scripts/gen-pieces.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pieces');

// Silhuetas em viewBox 45x45. Cada uma é uma lista de elementos SVG (sem estilo).
const BASE = '<path d="M12.6 38.6c0-1.7 1.2-2.9 2.9-2.9h14c1.7 0 2.9 1.2 2.9 2.9z"/><path d="M9.8 41.6v-1c0-1.2.9-2 2.1-2h21.2c1.2 0 2.1.8 2.1 2v1z"/>';
const anel = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5"/>`;
const SHAPES = {
  P: '<path d="M19.4 22h6.2c.3 5.4 2.4 8.8 5 11 .8.7 1.2 1.6 1.2 2.7H13.2c0-1.1.4-2 1.2-2.7 2.6-2.2 4.7-5.6 5-11z"/><circle cx="22.5" cy="14.2" r="5.8"/>' + anel(15.8, 19.6, 13.4) + BASE,
  R: '<path d="M16.4 19h12.2l1.6 16.7H14.8z"/><path d="M11.8 8h5v3.6h3.2V8h5v3.6h3.2V8h5v9l-3.4 3.2H15.2L11.8 17z"/><path d="M16.4 23.6h12.2" class="cut"/>' + BASE,
  N: '<path d="M15.2 35.7c0-4.6 2.2-7.4 5-10 1.6-1.5 2.4-3 2.3-4.6-1.8 2-3.8 2.5-6 3.1-1.6.5-2.4 2-4.2 2.6-2.5.8-4.7-1.3-3.9-3.7 1.1-3.2 3.5-5.3 5.1-8.3 1.4-2.6 2.8-4.5 5.1-5.7l-.2-5 3.8 3.3 2.7-3.8 1.3 5.3c6 2 9.4 7.7 9.4 15.1 0 4.2-1.2 7.4-1.2 11.7z"/><path d="M27.6 12.6c3.6 3 5.2 7.6 4.6 13.4" class="cut"/><circle cx="18.8" cy="15.4" r="1.6" class="eye"/><circle cx="11.6" cy="23.8" r=".8" class="eye"/>' + BASE,
  B: '<path d="M19 29h7c.4 3 1.8 5.2 3.8 6.7H15.2c2-1.5 3.4-3.7 3.8-6.7z"/><circle cx="22.5" cy="6.6" r="2.4"/><path d="M22.5 8.8c5.4 3.6 7.9 7.7 7.9 12.1 0 2.7-1.1 4.8-2.9 6.3h-10c-1.8-1.5-2.9-3.6-2.9-6.3 0-4.4 2.5-8.5 7.9-12.1z"/><path d="M25.6 14l-5.4 8" class="cut"/>' + anel(15.6, 26.6, 13.8) + BASE,
  Q: '<path d="M9.6 13.8l6 12.6 3.2-14.4 3.7 13.4L26.2 12l3.2 14.4 6-12.6-3.2 17.4c-.3 1.4.2 2.8 1 4.5H11.8c.8-1.7 1.3-3.1 1-4.5z"/><circle cx="9.2" cy="11.6" r="2.5"/><circle cx="18.6" cy="9.4" r="2.5"/><circle cx="26.4" cy="9.4" r="2.5"/><circle cx="35.8" cy="11.6" r="2.5"/><path d="M13.6 31.4c5.8-1.8 12-1.8 17.8 0" class="cut"/>' + BASE,
  K: '<path d="M20.6 2.8h3.8v3.4h3.6V10h-3.6v5h-3.8v-5H17V6.2h3.6z"/><path d="M13 35.7c-2-5-4.4-8.2-4.4-12.4 0-4 3-6.8 6.8-6.8 3 0 5.6 1.4 7.1 4 1.5-2.6 4.1-4 7.1-4 3.8 0 6.8 2.8 6.8 6.8 0 4.2-2.4 7.4-4.4 12.4z"/><path d="M13.6 31.6c5.8-1.8 12-1.8 17.8 0" class="cut"/>' + BASE,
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
