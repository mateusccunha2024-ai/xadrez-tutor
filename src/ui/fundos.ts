// Planos de fundo do app: desenhos próprios em SVG gerados por código (leves, montados só quando escolhidos).
import { COLECOES } from '../../server/src/economia/historia';
import { padraoFundo } from './motivos';

export interface FundoDef { id: string; nome: string; tom: 'claro' | 'escuro'; svg: () => string }

const W = 360, H = 720;
/** Pseudoaleatório fixo: o mesmo desenho em todo aparelho. */
function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function vezes(n: number, seed: number, f: (r: () => number, i: number) => string): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) out += f(r, i);
  return out;
}
const n = (v: number) => Math.round(v * 10) / 10;
const grad = (id: string, a: string, b: string, c = b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="0.5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const cheio = (fill: string) => `<rect width="${W}" height="${H}" fill="${fill}"/>`;
const circ = (x: number, y: number, r: number, fill: string, op = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" opacity="${n(op * 100) / 100}"/>`;
const svg = (corpo: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${corpo}</svg>`;
/** Ruído num quadro pequeno e repetido (rápido mesmo em celular fraco). */
const textura = (freq: string, matriz: string, seed: number) =>
  `<filter id="t" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="${matriz}"/></filter>`
  + `<pattern id="p" width="180" height="180" patternUnits="userSpaceOnUse"><rect width="180" height="180" filter="url(#t)"/></pattern>`;

export const FUNDOS: FundoDef[] = [
  { id: 'nuvens', nome: 'Céu com nuvens', tom: 'claro', svg: () => svg(`<defs>${grad('g', '#5aa7e8', '#a9d6f7', '#e8f6ff')}</defs>${cheio('url(#g)')}`
    + vezes(9, 11, (r, i) => { const x = r() * W, y = i * 80 + r() * 40, s = 18 + r() * 16; return `<g fill="#fff" opacity="0.85"><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s * 2.6)}" ry="${n(s * 0.8)}"/><circle cx="${n(x - s)}" cy="${n(y - s * 0.5)}" r="${n(s)}"/><circle cx="${n(x + s * 0.6)}" cy="${n(y - s * 0.7)}" r="${n(s * 1.2)}"/></g>`; })) },
  { id: 'cosmos', nome: 'Cosmos estrelado', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#0b0930', '#1b1046', '#05040f')}<radialGradient id="n"><stop offset="0" stop-color="#8a4bd8" stop-opacity="0.7"/><stop offset="1" stop-color="#8a4bd8" stop-opacity="0"/></radialGradient></defs>${cheio('url(#g)')}`
    + circ(90, 190, 170, 'url(#n)') + circ(300, 520, 200, 'url(#n)', 0.7)
    + vezes(150, 23, (r) => circ(r() * W, r() * H, r() < 0.05 ? 2.2 : 0.4 + r(), '#fff', 0.4 + r() * 0.6))) },
  { id: 'mar', nome: 'Fundo do mar', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#2aa7c9', '#0d5a86', '#04263f')}</defs>${cheio('url(#g)')}`
    + vezes(5, 5, (r, i) => `<path d="M${40 + i * 70} -10l${n(20 + r() * 25)} 0l${n(-60 - r() * 60)} 460l-20 0z" fill="#dffaff" opacity="0.08"/>`)
    + vezes(16, 9, (r, i) => { const x = i * 24 + r() * 12, h = 60 + r() * 130; return `<path d="M${n(x)} ${H}q${n(-22 + r() * 44)} ${n(-h / 2)} 0 ${n(-h)}" stroke="#1f8f6e" stroke-width="${n(5 + r() * 6)}" stroke-linecap="round" fill="none"/>`; })
    + vezes(34, 31, (r) => `<circle cx="${n(r() * W)}" cy="${n(r() * H)}" r="${n(2 + r() * 7)}" fill="none" stroke="#bff3ff" opacity="0.6"/>`)) },
  { id: 'lua', nome: 'Noite de lua', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#1a1030', '#3a1f4d', '#12081c')}</defs>${cheio('url(#g)')}`
    + circ(268, 120, 74, '#f4e9c1', 0.18) + circ(268, 120, 52, '#f4e9c1') + circ(252, 108, 9, '#d9cc9c') + circ(284, 136, 13, '#d9cc9c')
    + vezes(60, 7, (r) => circ(r() * W, r() * 420, 0.5 + r(), '#fff', 0.7))
    + `<path fill="#0a0512" d="M0 720V560l24-6v-50l12-34 12 34v60l30 8v-96h14v-22h10v22h14v-22h10v22h14v96l34-10v-40l22-52 22 52v60l40-6v-86l10-30 10 30v92l42 4v-44h34v-30l12-20 12 20v80V720z"/>`
    + vezes(10, 3, (r) => `<rect x="${n(92 + r() * 46)}" y="${n(500 + r() * 70)}" width="4" height="8" fill="#ffc75e"/>`)) },
  { id: 'marmore', nome: 'Mármore claro', tom: 'claro', svg: () => svg(`<defs>${textura('0.012 0.03', '0 0 0 0 0.45  0 0 0 0 0.47  0 0 0 0 0.52  0 0 0 2.6 -1.15', 4)}</defs>${cheio('#eeecea')}${cheio('url(#p)')}`) },
  { id: 'aco', nome: 'Aço escovado', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#59616b', '#3a4048', '#22262c')}${textura('0.005 0.6', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -0.55', 8)}</defs>${cheio('url(#g)')}${cheio('url(#p)')}`) },
  { id: 'feixes', nome: 'Feixes de neon', tom: 'escuro', svg: () => svg(cheio('#0a0718')
    + vezes(14, 41, (r, i) => { const x = r() * 520 - 80, cor = ['#19e3ff', '#ff3fd0', '#8b5cff'][i % 3]; const d = `M${n(x)} -10L${n(x - 190)} ${H + 10}`; return `<path d="${d}" stroke="${cor}" stroke-width="14" opacity="0.14"/><path d="${d}" stroke="${cor}" stroke-width="2" opacity="0.85"/>`; })) },
  { id: 'bolhas', nome: 'Bolhas rosa', tom: 'claro', svg: () => svg(`<defs>${grad('g', '#ffd1e8', '#ffb3d9', '#e7a6f2')}</defs>${cheio('url(#g)')}`
    + vezes(46, 17, (r, i) => circ(r() * W, r() * H, 10 + r() * 42, ['#fff', '#ff6fb5', '#c77dff'][i % 3], 0.18 + r() * 0.25))) },
  { id: 'tabuas', nome: 'Tábuas de madeira', tom: 'escuro', svg: () => svg(`<defs>${textura('0.12 0.006', '0 0 0 0 0.16  0 0 0 0 0.07  0 0 0 0 0.02  0 0 0 2 -0.75', 6)}</defs>${cheio('#8a5a32')}${cheio('url(#p)')}`
    + vezes(8, 13, (r, i) => `<rect x="${i * 48}" y="0" width="2" height="${H}" fill="#2c1608" opacity="0.7"/><rect x="${i * 48}" y="${n(r() * H)}" width="48" height="2" fill="#2c1608" opacity="0.7"/>`)) },
  { id: 'feltro', nome: 'Sala de jogos', tom: 'escuro', svg: () => svg(`<defs><radialGradient id="g" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="#2f8a57"/><stop offset="1" stop-color="#0d3a24"/></radialGradient>${textura('0.8', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 -0.45', 2)}</defs>${cheio('url(#g)')}${cheio('url(#p)')}<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="26" fill="none" stroke="#d8b76a" stroke-width="3" opacity="0.6"/>`) },
  { id: 'jornal', nome: 'Jornal de xadrez', tom: 'claro', svg: () => {
    const mini = (x: number, y: number) => `<g transform="translate(${x} ${y})"><rect width="80" height="80" fill="none" stroke="#3b362c"/>${vezes(64, 1, (_, i) => ((i + Math.floor(i / 8)) % 2 ? `<rect x="${(i % 8) * 10}" y="${Math.floor(i / 8) * 10}" width="10" height="10" fill="#3b362c" opacity="0.55"/>` : ''))}</g>`;
    const linhas = vezes(120, 19, (r, i) => `<rect x="${20 + (i % 2) * 168}" y="${60 + Math.floor(i / 2) * 11}" width="${n(100 + r() * 52)}" height="4" fill="#3b362c" opacity="0.35"/>`);
    return svg(`${cheio('#e9e2cd')}<rect x="20" y="22" width="320" height="18" fill="#2b261e" opacity="0.7"/>${linhas}<rect x="180" y="120" width="96" height="96" fill="#e9e2cd"/>${mini(188, 128)}<rect x="28" y="420" width="96" height="96" fill="#e9e2cd"/>${mini(36, 428)}`);
  } },
  { id: 'folhas', nome: 'Folhas', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#1f5a34', '#154228', '#0b2717')}</defs>${cheio('url(#g)')}`
    + vezes(70, 29, (r, i) => { const s = 0.6 + r() * 1.1; return `<g transform="translate(${n(r() * W)} ${n(r() * H)}) rotate(${n(r() * 360)}) scale(${n(s)})"><path d="M0-28C18-16 18 14 0 28C-18 14-18-16 0-28z" fill="${['#2e8b4a', '#4caf5f', '#1f6e3b'][i % 3]}" opacity="0.75"/><path d="M0-22V26" stroke="#bfe8b0" opacity="0.5"/></g>`; })) },
  { id: 'oitobits', nome: 'Mundo 8 bits', tom: 'claro', svg: () => {
    const q = 24;
    const morro = vezes(15, 37, (r, i) => { const h = 2 + Math.floor(r() * 5); return `<rect x="${i * q}" y="${H - h * q}" width="${q}" height="${h * q}" fill="#5bbf4a"/><rect x="${i * q}" y="${H - h * q}" width="${q}" height="8" fill="#8be067"/>`; });
    const nuvem = (x: number, y: number) => `<path fill="#fff" d="M${x} ${y}h24v-24h48v24h24v24h-96z"/>`;
    return svg(`${cheio('#7ec8ff')}${nuvem(24, 96)}${nuvem(216, 192)}${nuvem(96, 336)}<path fill="#ffd93d" d="M288 48h48v48h-48z"/>${morro}`);
  } },
  // ---------- fundos dos baús (ids bx-*, liberados pelo inventário) ----------
  { id: 'bx-colinas', nome: 'Colinas', tom: 'claro', svg: () => svg(`${cheio('#cfeeff')}${circ(280, 130, 46, '#ffe27a')}`
    + [['#a9dc8c', 470], ['#7cc26a', 560], ['#559e4f', 640]].map(([c, y]) => `<path fill="${c}" d="M0 ${y}q90 -90 180 0t180 0V720H0z"/>`).join('')) },
  { id: 'bx-pastilhas', nome: 'Pastilhas', tom: 'claro', svg: () => svg(cheio('#f4efe6') + vezes(180, 43, (r, i) => `<rect x="${(i % 9) * 40 + 3}" y="${Math.floor(i / 9) * 36 + 3}" width="34" height="30" rx="7" fill="${['#e8b4a0', '#a9c9c0', '#f0d48a', '#c7b6dd'][Math.floor(r() * 4)]}" opacity="0.6"/>`)) },
  { id: 'bx-ziguezague', nome: 'Zigue-zague', tom: 'escuro', svg: () => svg(cheio('#1d2b45') + vezes(16, 2, (_, i) => `<path d="M-20 ${i * 50}${'l40 -26l40 26'.repeat(5)}" fill="none" stroke="${i % 2 ? '#f2a65a' : '#5fb0c9'}" stroke-width="9" opacity="0.55"/>`)) },
  { id: 'bx-dunas', nome: 'Dunas', tom: 'claro', svg: () => svg(`<defs>${grad('g', '#ffd9a0', '#ffecc8', '#f6c97c')}</defs>${cheio('url(#g)')}${circ(90, 140, 40, '#fff3d6')}`
    + [['#e8ae62', 500], ['#d6944a', 580], ['#b97833', 660]].map(([c, y], i) => `<path fill="${c}" d="M0 ${y}q${100 + i * 40} -110 ${220 + i * 30} 0t160 -20V720H0z"/>`).join('')) },
  { id: 'bx-confete', nome: 'Confete', tom: 'claro', svg: () => svg(cheio('#fffaf2') + vezes(130, 53, (r, i) => `<rect x="${n(r() * W)}" y="${n(r() * H)}" width="11" height="5" rx="2" transform="rotate(${n(r() * 180)} ${n(r() * W)} ${n(r() * H)})" fill="${['#ef5da8', '#4aa8ff', '#ffc233', '#47c98b'][i % 4]}" opacity="0.75"/>`)) },
  { id: 'bx-chuva', nome: 'Noite de chuva', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#232d3f', '#161d2b', '#0b0f18')}</defs>${cheio('url(#g)')}`
    + vezes(110, 61, (r) => { const x = r() * W, y = r() * H; return `<path d="M${n(x)} ${n(y)}l-7 24" stroke="#9fc6ee" stroke-width="1.5" opacity="${n(0.25 + r() * 0.4)}"/>`; })
    + vezes(20, 67, (r) => circ(r() * W, 620 + r() * 90, 4 + r() * 9, '#ffcf6b', 0.25))) },
  { id: 'bx-coral', nome: 'Recife', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#1797a8', '#0b5c78', '#062c45')}</defs>${cheio('url(#g)')}`
    + vezes(18, 71, (r, i) => { const x = i * 21 + r() * 10, h = 50 + r() * 100, c = ['#ff7a68', '#ffb04d', '#d869c9'][i % 3]; return `<path d="M${n(x)} 720v${n(-h)}m0 ${n(h * 0.5)}l-16 -26m16 6l15 -30" stroke="${c}" stroke-width="9" stroke-linecap="round" fill="none"/>`; })
    + vezes(9, 73, (r) => { const x = r() * W, y = 80 + r() * 420; return `<path d="M${n(x)} ${n(y)}q14 -12 28 0q-14 12 -28 0l-10 -8v16z" fill="#ffe08a" opacity="0.7"/>`; })) },
  { id: 'bx-montanhas', nome: 'Montanhas', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#31286b', '#8a4a7d', '#ef8f62')}</defs>${cheio('url(#g)')}${circ(180, 400, 60, '#ffd38a', 0.9)}`
    + `<path fill="#4a3266" d="M0 520L90 380l60 90 80 -130 130 190V720H0z"/><path fill="#2b1d45" d="M0 620L120 480l80 100 70 -70 90 90V720H0z"/><path fill="#f4ecff" d="M230 340l26 38-18 -6-14 12-18 -8z"/>`) },
  { id: 'bx-nebulosa', nome: 'Nebulosa', tom: 'escuro', svg: () => svg(`<defs>${['#ff4fa3', '#35d0ff', '#8b5cff'].map((c, i) => `<radialGradient id="n${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.65"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>${cheio('#070512')}`
    + circ(90, 160, 190, 'url(#n0)') + circ(290, 360, 210, 'url(#n1)') + circ(120, 600, 200, 'url(#n2)')
    + vezes(130, 79, (r) => circ(r() * W, r() * H, 0.4 + r() * 1.3, '#fff', 0.5 + r() * 0.5))) },
  { id: 'bx-auroras', nome: 'Céu de auroras', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#04101f', '#0b2338', '#061019')}${grad('a', '#3dffb0', '#2fb6ff', '#8b5cff')}</defs>${cheio('url(#g)')}`
    + [0, 1, 2, 3].map((i) => `<path d="M-30 ${170 + i * 70}C80 ${60 + i * 90} 210 ${330 + i * 40} 390 ${120 + i * 80}" fill="none" stroke="url(#a)" stroke-width="${46 - i * 7}" opacity="${0.2 + i * 0.05}" stroke-linecap="round"/>`).join('')
    + vezes(80, 83, (r) => circ(r() * W, r() * H, 0.4 + r(), '#fff', 0.7))
    + `<path fill="#02070d" d="M0 720V640l40 -44 30 30 50 -66 50 70 40 -36 60 50 50 -54 40 40V720z"/>`) },
  // ---------- coleções históricas ----------
  ...COLECOES.flatMap((c) => c.fundos.map(([slug, , nome, tom, a, b, motivo, cor]): FundoDef => ({ id: `bx-${c.id}-${slug}`, nome, tom, svg: () => svg(`<defs>${grad('g', a, a, b)}${padraoFundo(motivo, cor)}</defs>${cheio('url(#g)')}${cheio('url(#m)')}`) }))),
];

export const isFundoId = (v: unknown): v is string => typeof v === 'string' && FUNDOS.some((f) => f.id === v);

/** Véu automático: o desenho fica por cima da cor do tema; se o tom não combina com o tema, fica mais fraco para o texto não sumir. */
export const forcaDoFundo = (tom: FundoDef['tom'], scheme: 'dark' | 'light'): number => ((tom === 'escuro') === (scheme === 'dark') ? 0.45 : 0.18);

export function aplicarFundoDoApp(id: string, scheme: 'dark' | 'light', doc: Document = document): void {
  const f = FUNDOS.find((x) => x.id === id);
  const root = doc.documentElement;
  if (f) {
    root.style.setProperty('--fundo-img', `url("data:image/svg+xml,${encodeURIComponent(f.svg())}")`);
    root.style.setProperty('--fundo-forca', String(forcaDoFundo(f.tom, scheme)));
  }
  root.toggleAttribute('data-fundo', !!f);
  root.removeAttribute('data-fundo-foto');
}
