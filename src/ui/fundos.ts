// Planos de fundo do app: desenhos próprios em SVG gerados por código (leves, montados só quando escolhidos).
import { COLECOES } from '../../server/src/economia/historia';
import { padraoFundo } from './motivos';

export interface FundoDef { id: string; nome: string; tom: 'claro' | 'escuro'; svg: () => string; categoria?: string; imagem?: string }

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
/** URL de produção do asset; os SVGs antigos continuam como fallback para temas históricos. */
export const fundoCss = (f: FundoDef, baseURI: string = typeof document !== 'undefined' ? document.baseURI : 'https://metchess.invalid/'): string => f.imagem ? `url("${new URL(f.imagem, baseURI).href}")` : `url("data:image/svg+xml,${encodeURIComponent(f.svg())}")`;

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

/** Brilho redondo e macio (gradiente radial que some na borda): luz, nuvem, bokeh sem filtro de desfoque. */
const brilho = (id: string, cor: string, op = 1) => `<radialGradient id="${id}"><stop offset="0" stop-color="${cor}" stop-opacity="${op}"/><stop offset="0.55" stop-color="${cor}" stop-opacity="${n(op * 0.45 * 100) / 100}"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></radialGradient>`;
const mancha = (x: number, y: number, rx: number, ry: number, fill: string, op = 1, rot = 0) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" opacity="${n(op * 100) / 100}"${rot ? ` transform="rotate(${rot} ${n(x)} ${n(y)})"` : ''}/>`;
/** Vinheta: escurece as bordas para o centro (onde fica o tabuleiro) respirar. */
const vinheta = (cor = '#000', op = 0.35) => `<radialGradient id="vh" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="${cor}" stop-opacity="0"/><stop offset="1" stop-color="${cor}" stop-opacity="${op}"/></radialGradient>`;

export const FUNDOS: FundoDef[] = [
  // Fundos grátis, redesenho de 12/2026: calmos, de pouco contraste e sem emenda de ladrilho (só o feltro usa grão fino).
  { id: 'nuvens', nome: 'Céu de porcelana', tom: 'claro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/nuvens.svg`, svg: () => svg(`<defs>${grad('g', '#7fb8ea', '#b9dbf6', '#eef7ff')}${brilho('c', '#ffffff', 0.95)}${brilho('s', '#fff6e0', 0.8)}</defs>${cheio('url(#g)')}`
    + mancha(300, 70, 150, 150, 'url(#s)')
    + vezes(7, 11, (r, i) => { const x = (i % 2 ? 250 : 90) + (r() - 0.5) * 120, y = 110 + i * 95 + r() * 30, s = 60 + r() * 40; return mancha(x, y, s * 1.9, s * 0.55, 'url(#c)', 0.9) + mancha(x + s * 0.4, y - s * 0.25, s, s * 0.5, 'url(#c)', 0.8); })) },
  { id: 'cosmos', nome: 'Cosmos profundo', tom: 'escuro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/cosmos.svg`, svg: () => svg(`<defs>${grad('g', '#0c0b2a', '#15123a', '#06050f')}${brilho('n', '#7a4fd0', 0.55)}${brilho('m', '#2f6fd0', 0.4)}${brilho('e', '#ffffff', 1)}</defs>${cheio('url(#g)')}`
    + mancha(70, 210, 230, 160, 'url(#n)', 1, -20) + mancha(300, 540, 240, 170, 'url(#m)', 1, 25)
    + vezes(70, 23, (r) => circ(r() * W, r() * H, 0.4 + r() * 0.8, '#fff', 0.25 + r() * 0.45))
    + [[62, 120], [292, 210], [120, 470], [250, 640]].map(([x, y]) => mancha(x, y, 7, 7, 'url(#e)') + circ(x, y, 1.3, '#fff')).join('')) },
  { id: 'mar', nome: 'Abismo oceânico', tom: 'escuro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/mar.svg`, svg: () => svg(`<defs>${grad('g', '#1f86a8', '#0b4d72', '#041c30')}<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dffaff" stop-opacity="0.22"/><stop offset="1" stop-color="#dffaff" stop-opacity="0"/></linearGradient>${brilho('l', '#bff3ff', 0.35)}</defs>${cheio('url(#g)')}`
    + mancha(180, -20, 260, 120, 'url(#l)')
    + vezes(4, 5, (r, i) => `<path d="M${n(70 + i * 70 + r() * 20)} -10h${n(26 + r() * 20)}l${n(-90 - r() * 40)} 520h-30z" fill="url(#f)"/>`)
    + `<path d="M0 720V640Q90 610 180 632T360 618V720Z" fill="#03131f" opacity="0.55"/>`
    + vezes(14, 31, (r) => `<circle cx="${n(40 + r() * 280)}" cy="${n(120 + r() * 480)}" r="${n(1.5 + r() * 3.5)}" fill="none" stroke="#bff3ff" stroke-width="1" opacity="${n(0.2 + r() * 0.3)}"/>`)) },
  { id: 'lua', nome: 'Cidade lunar', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/lua.svg`, svg: () => svg(`<defs>${grad('g', '#14102a', '#2a1c45', '#0e0a1a')}${brilho('h', '#f4e9c1', 0.45)}</defs>${cheio('url(#g)')}`
    + mancha(262, 130, 120, 120, 'url(#h)') + circ(262, 130, 40, '#f3e8c4') + circ(250, 120, 7, '#ded1a6', 0.7) + circ(276, 144, 10, '#ded1a6', 0.6)
    + vezes(45, 7, (r) => circ(r() * W, r() * 430, 0.4 + r() * 0.8, '#fff', 0.3 + r() * 0.5))
    + `<path fill="#1c1430" d="M0 720V600Q60 570 130 592T260 580T360 596V720Z"/>`
    + `<path fill="#0b0714" d="M0 720V646Q80 626 150 640L150 604h-8v-14h8v6h8v-6h8v6h8v-6h8v14h-8v46Q260 630 360 652V720Z"/>`) },
  { id: 'marmore', nome: 'Mármore Calacatta', tom: 'claro', categoria: 'Materiais', imagem: `${BASE}backgrounds/marmore.svg`, svg: () => svg(`<defs>${grad('g', '#f4f2ee', '#ebe8e2', '#f2efea')}${brilho('c', '#c9c5bd', 0.5)}</defs>${cheio('url(#g)')}`
    + mancha(60, 160, 220, 90, 'url(#c)', 0.8, -30) + mancha(300, 470, 240, 100, 'url(#c)', 0.7, -35) + mancha(120, 650, 200, 70, 'url(#c)', 0.6, -25)
    + vezes(6, 4, (r, i) => { const y = 40 + i * 120 + r() * 50; return `<path d="M-20 ${n(y + 140)}C${n(60 + r() * 60)} ${n(y + 80 + r() * 40)} ${n(160 + r() * 60)} ${n(y + 30 + r() * 60)} ${n(380)} ${n(y - 40 + r() * 30)}" fill="none" stroke="#9b968c" stroke-width="${n(0.6 + r() * 1.1)}" opacity="${n(0.25 + r() * 0.25)}"/><path d="M${n(120 + r() * 80)} ${n(y + 60)}q${n(30 + r() * 30)} ${n(-14 - r() * 20)} ${n(70 + r() * 30)} ${n(-30 - r() * 20)}" fill="none" stroke="#a8a398" stroke-width="0.6" opacity="0.3"/>`; })) },
  { id: 'aco', nome: 'Titânio escovado', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/aco.svg`, svg: () => svg(`<defs>${grad('g', '#4f5762', '#353b44', '#23272d')}<pattern id="e" width="${W}" height="6" patternUnits="userSpaceOnUse"><rect y="0" width="${W}" height="1" fill="#fff" opacity="0.05"/><rect y="3" width="${W}" height="1" fill="#000" opacity="0.08"/></pattern><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0.3" stop-color="#fff" stop-opacity="0"/><stop offset="0.48" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.62" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${cheio('url(#g)')}${cheio('url(#e)')}${cheio('url(#b)')}`) },
  { id: 'feixes', nome: 'Prisma espectral', tom: 'escuro', categoria: 'Futuristas', imagem: `${BASE}backgrounds/feixes.svg`, svg: () => svg(`<defs>${['#19e3ff', '#ff3fd0', '#8b5cff'].map((c, i) => `<linearGradient id="f${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="0.5" stop-color="${c}" stop-opacity="0.35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join('')}</defs>${cheio('#0a0818')}`
    + [[-40, 0], [120, 1], [260, 2], [400, 0]].map(([x, i]) => `<path d="M${x} -10h70l-220 740h-70z" fill="url(#f${i})"/><path d="M${x + 35} -10l-220 740" stroke="${['#19e3ff', '#ff3fd0', '#8b5cff'][i]}" stroke-width="1.2" opacity="0.6"/>`).join('')) },
  { id: 'bolhas', nome: 'Vidro iridescente', tom: 'claro', categoria: 'Minimalistas', imagem: `${BASE}backgrounds/bolhas.svg`, svg: () => svg(`<defs>${grad('g', '#ffe0ef', '#ffc9e3', '#efc2f2')}${['#ffffff', '#ff7fbf', '#c88dff'].map((c, i) => brilho(`b${i}`, c, 0.6)).join('')}</defs>${cheio('url(#g)')}`
    + vezes(16, 17, (r, i) => { const s = 30 + r() * 70; return mancha(r() * W, r() * H, s, s, `url(#b${i % 3})`, 0.7 + r() * 0.3); })) },
  { id: 'tabuas', nome: 'Nogueira imperial', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/tabuas.svg`, svg: () => svg(`<defs>${vinheta('#1a0c04', 0.4)}</defs>${cheio('#7a4e2c')}`
    + vezes(8, 13, (r, i) => { const x = i * 45, tons = ['#7d502d', '#86583a', '#714728', '#8a5d36']; const corte = 120 + r() * 480;
      let veios = '';
      for (let k = 0; k < 5; k++) { const vx = x + 6 + k * 8 + r() * 4; veios += `<path d="M${n(vx)} 0C${n(vx + 5 - r() * 10)} 180 ${n(vx - 5 + r() * 10)} 420 ${n(vx + 3 - r() * 6)} 720" fill="none" stroke="#3a2010" stroke-width="${n(0.6 + r())}" opacity="${n(0.18 + r() * 0.15)}"/>`; }
      return `<rect x="${x}" y="0" width="45" height="${H}" fill="${tons[i % 4]}"/>${veios}<rect x="${x}" y="0" width="1.5" height="${H}" fill="#2a160a" opacity="0.6"/><rect x="${x + 1.5}" y="0" width="1" height="${H}" fill="#fff" opacity="0.06"/><rect x="${x}" y="${n(corte)}" width="45" height="1.5" fill="#2a160a" opacity="0.55"/>`; })
    + cheio('url(#vh)')) },
  { id: 'feltro', nome: 'Feltro de clube', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/feltro.svg`, svg: () => svg(`<defs><radialGradient id="g" cx="0.5" cy="0.32" r="0.8"><stop offset="0" stop-color="#2c7d52"/><stop offset="0.6" stop-color="#18573a"/><stop offset="1" stop-color="#0b2d1e"/></radialGradient>${brilho('l', '#fff1c8', 0.22)}${textura('0.9', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 -0.4', 2)}${vinheta('#000', 0.45)}</defs>${cheio('url(#g)')}${cheio('url(#p)')}`
    + mancha(180, 200, 260, 220, 'url(#l)') + cheio('url(#vh)')) },
  { id: 'jornal', nome: 'Arquivo editorial', tom: 'claro', categoria: 'Clássicos', imagem: `${BASE}backgrounds/jornal.svg`, svg: () => {
    const tinta = '#3b362c';
    const mini = (x: number, y: number) => `<g transform="translate(${x} ${y})"><rect width="72" height="72" fill="none" stroke="${tinta}" stroke-width="1" opacity="0.5"/>${vezes(64, 1, (_, i) => ((i + Math.floor(i / 8)) % 2 ? `<rect x="${(i % 8) * 9}" y="${Math.floor(i / 8) * 9}" width="9" height="9" fill="${tinta}" opacity="0.22"/>` : ''))}</g>`;
    const coluna = (x: number, y0: number, y1: number, seed: number) => vezes(Math.floor((y1 - y0) / 14), seed, (r, i) => `<rect x="${x}" y="${y0 + i * 14}" width="${n(i % 9 === 8 ? 60 + r() * 40 : 140 + r() * 12)}" height="3" rx="1.5" fill="${tinta}" opacity="0.12"/>`);
    return svg(`${cheio('#efe9d9')}<rect x="24" y="30" width="312" height="14" rx="2" fill="${tinta}" opacity="0.28"/><rect x="24" y="54" width="312" height="1" fill="${tinta}" opacity="0.3"/><rect x="179.5" y="70" width="1" height="620" fill="${tinta}" opacity="0.15"/>${coluna(24, 72, 690, 19)}${coluna(192, 72, 330, 29)}${mini(228, 346)}${coluna(192, 440, 690, 39)}`);
  } },
  { id: 'folhas', nome: 'Floresta botânica', tom: 'escuro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/folhas.svg`, svg: () => svg(`<defs>${grad('g', '#1d4f31', '#163f27', '#0c2617')}${vinheta('#000', 0.35)}</defs>${cheio('url(#g)')}`
    + [[30, 60, 130, 1.9], [330, 150, 220, 1.6], [20, 520, 40, 2.1], [340, 640, 250, 1.8], [190, 720, 180, 1.4]].map(([x, y, a, s], i) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity="${i % 2 ? 0.35 : 0.45}"><path d="M0-60C40-36 40 30 0 60C-40 30-40-36 0-60z" fill="${i % 2 ? '#2f7a4a' : '#3d8f57'}"/><path d="M0-54V56" stroke="#0e2a19" stroke-width="2" opacity="0.5"/>${[-30, -10, 10, 30].map((v) => `<path d="M0 ${v}l-22 -14M0 ${v}l22 -14" stroke="#0e2a19" stroke-width="1.2" opacity="0.4"/>`).join('')}</g>`).join('')
    + cheio('url(#vh)')) },
  { id: 'oitobits', nome: 'Pixel retrô', tom: 'claro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/oitobits.svg`, svg: () => {
    const q = 24;
    const ceu = ['#6fb7f2', '#7fc2f5', '#90ccf7', '#a3d6f9', '#b7e0fb'].map((c, i) => `<rect y="${i * 96}" width="${W}" height="${i === 4 ? H : 96}" fill="${c}"/>`).join('');
    const morro = (cor: string, topo: string, base: number, seed: number) => vezes(15, seed, (r, i) => { const h = base + Math.floor(r() * 3); return `<rect x="${i * q}" y="${H - h * q}" width="${q}" height="${h * q}" fill="${cor}"/><rect x="${i * q}" y="${H - h * q}" width="${q}" height="6" fill="${topo}"/>`; });
    const nuvem = (x: number, y: number) => `<path fill="#fff" opacity="0.9" d="M${x} ${y}h24v-24h48v24h24v24h-96z"/>`;
    return svg(`${ceu}${nuvem(24, 120)}${nuvem(216, 230)}${nuvem(72, 380)}<path fill="#ffe27a" d="M288 48h48v48h-48z"/>${morro('#8fd07e', '#b6e7a4', 4, 37)}${morro('#5fae54', '#7cc46c', 2, 41)}`);
  } },
  // ---------- novas artes premium (SVGs vetoriais 2048×2048 em public/backgrounds) ----------
  { id: 'obsidiana', nome: 'Obsidiana vulcânica', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/obsidiana.svg`, svg: () => svg(cheio('#10151d')) },
  { id: 'esmeralda', nome: 'Cristal esmeralda', tom: 'escuro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/esmeralda.svg`, svg: () => svg(cheio('#07503e')) },
  { id: 'biblioteca', nome: 'Biblioteca privada', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/biblioteca.svg`, svg: () => svg(cheio('#171411')) },
  { id: 'cobre', nome: 'Cobre acetinado', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/cobre.svg`, svg: () => svg(cheio('#874c34')) },
  { id: 'aurora', nome: 'Aurora boreal', tom: 'escuro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/aurora.svg`, svg: () => svg(cheio('#071627')) },
  { id: 'glaciar', nome: 'Reino glacial', tom: 'claro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/glaciar.svg`, svg: () => svg(cheio('#5f8fa2')) },
  { id: 'vulcao', nome: 'Reino vulcânico', tom: 'escuro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/vulcao.svg`, svg: () => svg(cheio('#160f17')) },
  { id: 'travertino', nome: 'Travertino romano', tom: 'claro', categoria: 'Materiais', imagem: `${BASE}backgrounds/travertino.svg`, svg: () => svg(cheio('#d8cbb6')) },
  { id: 'ametista', nome: 'Ametista facetada', tom: 'escuro', categoria: 'Fantasia', imagem: `${BASE}backgrounds/ametista.svg`, svg: () => svg(cheio('#33254f')) },
  // ---------- expansão premium: materiais e ambientes autorais ----------
  { id: 'mogno', nome: 'Mogno brasileiro', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/mogno.svg`, svg: () => svg(cheio('#d18b68')) },
  { id: 'ebano', nome: 'Ébano acetinado', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/ebano.svg`, svg: () => svg(cheio('#8e9aa5')) },
  { id: 'marmore-verde', nome: 'Verde serpentino', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/marmore-verde.svg`, svg: () => svg(cheio('#b9cbb0')) },
  { id: 'onix', nome: 'Ônix negro', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/onix.svg`, svg: () => svg(cheio('#d5b77c')) },
  { id: 'sala-torneio', nome: 'Grande salão', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/sala-torneio.svg`, svg: () => svg(cheio('#e2b77d')) },
  { id: 'clube-privado', nome: 'Clube reservado', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/clube-privado.svg`, svg: () => svg(cheio('#d4a45e')) },
  { id: 'estudio-cinema', nome: 'Estúdio noir', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/estudio-cinema.svg`, svg: () => svg(cheio('#b5d4e8')) },
  { id: 'azul-petroleo', nome: 'Azul petróleo', tom: 'escuro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/azul-petroleo.svg`, svg: () => svg(cheio('#9ce2dc')) },
  { id: 'carmesim', nome: 'Seda carmesim', tom: 'escuro', categoria: 'Atmosferas', imagem: `${BASE}backgrounds/carmesim.svg`, svg: () => svg(cheio('#ef9b9e')) },
  { id: 'ouro-noturno', nome: 'Ouro noturno', tom: 'escuro', categoria: 'Minimalistas', imagem: `${BASE}backgrounds/ouro-noturno.svg`, svg: () => svg(cheio('#f0d69a')) },
  { id: 'gotico', nome: 'Catedral gótica', tom: 'escuro', categoria: 'Cinematográficos', imagem: `${BASE}backgrounds/gotico.svg`, svg: () => svg(cheio('#c5d9e7')) },
  { id: 'couro', nome: 'Couro artesanal', tom: 'escuro', categoria: 'Materiais', imagem: `${BASE}backgrounds/couro.svg`, svg: () => svg(cheio('#d4a17c')) },
  // ---------- fundos dos baús (ids bx-*, liberados pelo inventário) ----------
  { id: 'bx-colinas', categoria: 'Colecionáveis', nome: 'Colinas', tom: 'claro', svg: () => svg(`${cheio('#cfeeff')}${circ(280, 130, 46, '#ffe27a')}`
    + [['#a9dc8c', 470], ['#7cc26a', 560], ['#559e4f', 640]].map(([c, y]) => `<path fill="${c}" d="M0 ${y}q90 -90 180 0t180 0V720H0z"/>`).join('')) },
  { id: 'bx-pastilhas', categoria: 'Colecionáveis', nome: 'Pastilhas', tom: 'claro', svg: () => svg(cheio('#f4efe6') + vezes(180, 43, (r, i) => `<rect x="${(i % 9) * 40 + 3}" y="${Math.floor(i / 9) * 36 + 3}" width="34" height="30" rx="7" fill="${['#e8b4a0', '#a9c9c0', '#f0d48a', '#c7b6dd'][Math.floor(r() * 4)]}" opacity="0.6"/>`)) },
  { id: 'bx-ziguezague', categoria: 'Colecionáveis', nome: 'Zigue-zague', tom: 'escuro', svg: () => svg(cheio('#1d2b45') + vezes(16, 2, (_, i) => `<path d="M-20 ${i * 50}${'l40 -26l40 26'.repeat(5)}" fill="none" stroke="${i % 2 ? '#f2a65a' : '#5fb0c9'}" stroke-width="9" opacity="0.55"/>`)) },
  { id: 'bx-dunas', categoria: 'Colecionáveis', nome: 'Dunas', tom: 'claro', svg: () => svg(`<defs>${grad('g', '#ffd9a0', '#ffecc8', '#f6c97c')}</defs>${cheio('url(#g)')}${circ(90, 140, 40, '#fff3d6')}`
    + [['#e8ae62', 500], ['#d6944a', 580], ['#b97833', 660]].map(([c, y], i) => `<path fill="${c}" d="M0 ${y}q${100 + i * 40} -110 ${220 + i * 30} 0t160 -20V720H0z"/>`).join('')) },
  { id: 'bx-confete', categoria: 'Colecionáveis', nome: 'Confete', tom: 'claro', svg: () => svg(cheio('#fffaf2') + vezes(130, 53, (r, i) => `<rect x="${n(r() * W)}" y="${n(r() * H)}" width="11" height="5" rx="2" transform="rotate(${n(r() * 180)} ${n(r() * W)} ${n(r() * H)})" fill="${['#ef5da8', '#4aa8ff', '#ffc233', '#47c98b'][i % 4]}" opacity="0.75"/>`)) },
  { id: 'bx-chuva', categoria: 'Colecionáveis', nome: 'Noite de chuva', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#232d3f', '#161d2b', '#0b0f18')}</defs>${cheio('url(#g)')}`
    + vezes(110, 61, (r) => { const x = r() * W, y = r() * H; return `<path d="M${n(x)} ${n(y)}l-7 24" stroke="#9fc6ee" stroke-width="1.5" opacity="${n(0.25 + r() * 0.4)}"/>`; })
    + vezes(20, 67, (r) => circ(r() * W, 620 + r() * 90, 4 + r() * 9, '#ffcf6b', 0.25))) },
  { id: 'bx-coral', categoria: 'Colecionáveis', nome: 'Recife', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#1797a8', '#0b5c78', '#062c45')}</defs>${cheio('url(#g)')}`
    + vezes(18, 71, (r, i) => { const x = i * 21 + r() * 10, h = 50 + r() * 100, c = ['#ff7a68', '#ffb04d', '#d869c9'][i % 3]; return `<path d="M${n(x)} 720v${n(-h)}m0 ${n(h * 0.5)}l-16 -26m16 6l15 -30" stroke="${c}" stroke-width="9" stroke-linecap="round" fill="none"/>`; })
    + vezes(9, 73, (r) => { const x = r() * W, y = 80 + r() * 420; return `<path d="M${n(x)} ${n(y)}q14 -12 28 0q-14 12 -28 0l-10 -8v16z" fill="#ffe08a" opacity="0.7"/>`; })) },
  { id: 'bx-montanhas', categoria: 'Colecionáveis', nome: 'Montanhas', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#31286b', '#8a4a7d', '#ef8f62')}</defs>${cheio('url(#g)')}${circ(180, 400, 60, '#ffd38a', 0.9)}`
    + `<path fill="#4a3266" d="M0 520L90 380l60 90 80 -130 130 190V720H0z"/><path fill="#2b1d45" d="M0 620L120 480l80 100 70 -70 90 90V720H0z"/><path fill="#f4ecff" d="M230 340l26 38-18 -6-14 12-18 -8z"/>`) },
  { id: 'bx-nebulosa', categoria: 'Colecionáveis', nome: 'Nebulosa', tom: 'escuro', svg: () => svg(`<defs>${['#ff4fa3', '#35d0ff', '#8b5cff'].map((c, i) => `<radialGradient id="n${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.65"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>${cheio('#070512')}`
    + circ(90, 160, 190, 'url(#n0)') + circ(290, 360, 210, 'url(#n1)') + circ(120, 600, 200, 'url(#n2)')
    + vezes(130, 79, (r) => circ(r() * W, r() * H, 0.4 + r() * 1.3, '#fff', 0.5 + r() * 0.5))) },
  { id: 'bx-auroras', categoria: 'Colecionáveis', nome: 'Céu de auroras', tom: 'escuro', svg: () => svg(`<defs>${grad('g', '#04101f', '#0b2338', '#061019')}${grad('a', '#3dffb0', '#2fb6ff', '#8b5cff')}</defs>${cheio('url(#g)')}`
    + [0, 1, 2, 3].map((i) => `<path d="M-30 ${170 + i * 70}C80 ${60 + i * 90} 210 ${330 + i * 40} 390 ${120 + i * 80}" fill="none" stroke="url(#a)" stroke-width="${46 - i * 7}" opacity="${0.2 + i * 0.05}" stroke-linecap="round"/>`).join('')
    + vezes(80, 83, (r) => circ(r() * W, r() * H, 0.4 + r(), '#fff', 0.7))
    + `<path fill="#02070d" d="M0 720V640l40 -44 30 30 50 -66 50 70 40 -36 60 50 50 -54 40 40V720z"/>`) },
  // ---------- coleções históricas ----------
  ...COLECOES.flatMap((c) => c.fundos.map(([slug, , nome, tom, a, b, motivo, cor]): FundoDef => ({ id: `bx-${c.id}-${slug}`, nome, tom, categoria: 'Colecionáveis', svg: () => svg(`<defs>${grad('g', a, a, b)}${padraoFundo(motivo, cor)}</defs>${cheio('url(#g)')}${cheio('url(#m)')}`) }))),
];

export const isFundoId = (v: unknown): v is string => typeof v === 'string' && FUNDOS.some((f) => f.id === v);

/** Véu automático: o desenho fica por cima da cor do tema; se o tom não combina com o tema, fica mais fraco para o texto não sumir. */
export const forcaDoFundo = (tom: FundoDef['tom'], scheme: 'dark' | 'light'): number => ((tom === 'escuro') === (scheme === 'dark') ? 0.45 : 0.18);

export function aplicarFundoDoApp(id: string, scheme: 'dark' | 'light', doc: Document = document): void {
  const f = FUNDOS.find((x) => x.id === id);
  const root = doc.documentElement;
  if (f) {
    root.style.setProperty('--fundo-img', fundoCss(f, doc.baseURI));
    root.style.setProperty('--fundo-forca', String(forcaDoFundo(f.tom, scheme)));
  }
  root.toggleAttribute('data-fundo', !!f);
  root.removeAttribute('data-fundo-foto');
}
