// Coleção de tabuleiros ORIGINAIS (arte própria em SVG, sem copiar nenhum site).
// Cada modelo é UMA imagem 8x8 esticada no tabuleiro todo (variável --board-image), igual ao tema.
// a8 é casa clara; vale nas duas orientações.

export interface BoardDef {
  id: string;
  nome: string;
  /** Cores aproximadas, só para ícones e testes de contraste. */
  light: string;
  dark: string;
  /** SVG completo (viewBox 0 0 8 8) ou null = usa as cores do tema. */
  svg: (() => string) | null;
}

/** Parâmetros normalizados de material 2.5D; não representam um renderer PBR físico. */
export type BoardMaterialKind = 'neutral' | 'wood' | 'matte' | 'ice' | 'stone' | 'marble' | 'slate' | 'paper' | 'neon' | 'water' | 'foliage' | 'sand' | 'highContrast';
export interface BoardMaterialProfile {
  /** 0 = polido, 1 = muito rugoso. */
  roughness: number;
  /** Relevo visual discreto, de 0 a 1. */
  relief: number;
  /** Microtextura superficial, de 0 a 1. */
  grain: number;
  /** Reflexividade reservada para a etapa de reflexos, de 0 a 1. */
  reflectivity: number;
  /** Intensidade emissiva reservada para a etapa de bloom, de 0 a 1. */
  emission: number;
}

export const BOARD_MATERIALS: Record<BoardMaterialKind, BoardMaterialProfile> = {
  neutral: { roughness: 0.55, relief: 0.04, grain: 0.02, reflectivity: 0.06, emission: 0 },
  wood: { roughness: 0.82, relief: 0.16, grain: 0.08, reflectivity: 0.05, emission: 0 },
  matte: { roughness: 0.92, relief: 0.03, grain: 0.02, reflectivity: 0.02, emission: 0 },
  ice: { roughness: 0.22, relief: 0.03, grain: 0.01, reflectivity: 0.22, emission: 0 },
  stone: { roughness: 0.62, relief: 0.08, grain: 0.04, reflectivity: 0.08, emission: 0 },
  marble: { roughness: 0.28, relief: 0.05, grain: 0.02, reflectivity: 0.2, emission: 0 },
  slate: { roughness: 0.88, relief: 0.1, grain: 0.06, reflectivity: 0.04, emission: 0 },
  paper: { roughness: 0.98, relief: 0.08, grain: 0.07, reflectivity: 0.01, emission: 0 },
  neon: { roughness: 0.3, relief: 0.02, grain: 0, reflectivity: 0.16, emission: 0.65 },
  water: { roughness: 0.1, relief: 0.02, grain: 0.01, reflectivity: 0.3, emission: 0 },
  foliage: { roughness: 0.88, relief: 0.09, grain: 0.05, reflectivity: 0.03, emission: 0 },
  sand: { roughness: 0.99, relief: 0.13, grain: 0.09, reflectivity: 0.01, emission: 0 },
  highContrast: { roughness: 1, relief: 0, grain: 0, reflectivity: 0, emission: 0 },
};

export const BOARD_MATERIAL_BY_ID: Record<string, BoardMaterialKind> = {
  tema: 'neutral',
  classica: 'wood',
  torneio: 'matte',
  gelo: 'ice',
  noite: 'stone',
  madeira: 'wood',
  marmore: 'marble',
  ardosia: 'slate',
  papel: 'paper',
  neon: 'neon',
  oceano: 'water',
  floresta: 'foliage',
  areia: 'sand',
  contraste: 'highContrast',
};

export function getBoardMaterial(id: string): BoardMaterialProfile {
  const board = getBoard(id);
  return BOARD_MATERIALS[BOARD_MATERIAL_BY_ID[board.id] ?? 'neutral'];
}

function darkRects(): string {
  let r = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2 === 1) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  return r;
}

interface Spec {
  light: string; dark: string; defs?: string;
  /** Preenchimento das casas claras/escuras (pode referenciar url(#id) de `defs`). */
  lightFill?: string; darkFill?: string;
  /** Camadas desenhadas por cima (texturas, linhas). */
  over?: string;
}

function build(s: Spec): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" preserveAspectRatio="none">`
    + (s.defs ? `<defs>${s.defs}</defs>` : '')
    + `<rect width="8" height="8" fill="${s.lightFill ?? s.light}"/>`
    + `<g fill="${s.darkFill ?? s.dark}">${darkRects()}</g>${s.over ?? ''}</svg>`;
}

/** Ruído como camada translúcida: `matrix` transforma RGBA do ruído em cor/alpha. */
function noise(id: string, freq: string, octaves: number, matrix: string, type: 'fractalNoise' | 'turbulence' = 'fractalNoise', seed = 3): string {
  return `<filter id="${id}" x="0" y="0" width="8" height="8" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">`
    + `<feTurbulence type="${type}" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}"/>`
    + `<feColorMatrix type="matrix" values="${matrix}"/></filter>`;
}
const layer = (id: string, op = 1) => `<rect width="8" height="8" filter="url(#${id})" opacity="${op}"/>`;

export const BOARDS: BoardDef[] = [
  { id: 'tema', nome: 'Cores do tema', light: '#f0d9b5', dark: '#b58863', svg: null },
  {
    id: 'classica', nome: 'Madeira clássica', light: '#f0d9b5', dark: '#b58863',
    svg: () => build({
      light: '#f0d9b5', dark: '#b58863',
      defs: `<linearGradient id="cl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e4c4"/><stop offset="1" stop-color="#e8cd9f"/></linearGradient>`
        + `<linearGradient id="cd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c0946d"/><stop offset="1" stop-color="#a77a54"/></linearGradient>`,
      lightFill: 'url(#cl)', darkFill: 'url(#cd)',
    }),
  },
  {
    id: 'torneio', nome: 'Verde torneio', light: '#eeeed2', dark: '#6b9a4f',
    svg: () => build({
      light: '#eeeed2', dark: '#6b9a4f',
      defs: `<linearGradient id="tl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4dc"/><stop offset="1" stop-color="#e4e4c6"/></linearGradient>`
        + `<linearGradient id="td" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78a85a"/><stop offset="1" stop-color="#5e8b45"/></linearGradient>`,
      lightFill: 'url(#tl)', darkFill: 'url(#td)',
    }),
  },
  {
    id: 'gelo', nome: 'Azul gelo', light: '#e6f1f8', dark: '#7fa6c4',
    svg: () => build({
      light: '#e6f1f8', dark: '#7fa6c4',
      defs: `<linearGradient id="il" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3f9fd"/><stop offset="1" stop-color="#d6e7f2"/></linearGradient>`
        + `<linearGradient id="id" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb4d0"/><stop offset="1" stop-color="#6c93b3"/></linearGradient>`,
      lightFill: 'url(#il)', darkFill: 'url(#id)',
    }),
  },
  {
    id: 'noite', nome: 'Noite', light: '#8b93b0', dark: '#3c4262',
    svg: () => build({
      light: '#8b93b0', dark: '#3c4262',
      defs: `<linearGradient id="nl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#98a0bc"/><stop offset="1" stop-color="#7d86a4"/></linearGradient>`
        + `<linearGradient id="nd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#454c6e"/><stop offset="1" stop-color="#323857"/></linearGradient>`,
      lightFill: 'url(#nl)', darkFill: 'url(#nd)',
    }),
  },
  {
    id: 'madeira', nome: 'Madeira com veios', light: '#ecc98e', dark: '#9a6535',
    svg: () => build({
      light: '#ecc98e', dark: '#9a6535',
      defs: noise('g', '0.12 2.6', 3, '0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0 0.03  0 0 0 1.6 -0.55', 'fractalNoise', 7),
      over: layer('g', 0.55),
    }),
  },
  {
    id: 'marmore', nome: 'Mármore', light: '#ecebe8', dark: '#6f7a86',
    svg: () => build({
      light: '#ecebe8', dark: '#6f7a86',
      defs: noise('v', '0.11 0.07', 4, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3 0 0 0 -1.15', 'turbulence', 11)
        + noise('s', '0.18', 2, '0 0 0 0 0.1  0 0 0 0 0.12  0 0 0 0 0.16  0 0 0 0.9 -0.35', 'fractalNoise', 2),
      over: layer('v', 0.7) + layer('s', 0.25),
    }),
  },
  {
    id: 'ardosia', nome: 'Ardósia', light: '#8d98a3', dark: '#3b434c',
    svg: () => build({
      light: '#8d98a3', dark: '#3b434c',
      defs: noise('r', '1.3', 3, '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.4 -0.45', 'fractalNoise', 5),
      over: layer('r', 0.35),
    }),
  },
  {
    id: 'papel', nome: 'Papel antigo', light: '#f3e8cf', dark: '#c9b48a',
    svg: () => build({
      light: '#f3e8cf', dark: '#c9b48a',
      defs: noise('p', '0.9', 2, '0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.1  0 0 0 0.9 -0.3', 'fractalNoise', 9),
      over: layer('p', 0.3) + `<rect x="0.04" y="0.04" width="7.92" height="7.92" fill="none" stroke="#7a5c2e" stroke-width="0.06" opacity="0.5"/>`,
    }),
  },
  {
    id: 'neon', nome: 'Neon', light: '#1d2147', dark: '#0b0d22',
    svg: () => {
      let grid = '';
      for (let i = 0; i <= 8; i++) grid += `<path d="M${i} 0V8M0 ${i}H8"/>`;
      return build({
        light: '#1d2147', dark: '#0b0d22',
        defs: `<filter id="b" x="0" y="0" width="8" height="8" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="0.05"/></filter>`,
        over: `<g fill="none" stroke="#19e3ff" stroke-width="0.04" opacity="0.7">${grid}</g>`
          + `<g fill="none" stroke="#ff3fd0" stroke-width="0.07" opacity="0.5" filter="url(#b)"><rect x="0.03" y="0.03" width="7.94" height="7.94"/></g>`,
      });
    },
  },
  {
    id: 'oceano', nome: 'Oceano', light: '#bfe3ee', dark: '#2c7a9a',
    svg: () => build({
      light: '#bfe3ee', dark: '#2c7a9a',
      defs: `<linearGradient id="o" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#e3f6fa"/><stop offset="1" stop-color="#8fc9dc"/></linearGradient>`
        + `<linearGradient id="d" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#3c93b4"/><stop offset="1" stop-color="#16506d"/></linearGradient>`
        + noise('w', '0.12 0.5', 2, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -0.6', 'fractalNoise', 4),
      lightFill: 'url(#o)', darkFill: 'url(#d)', over: layer('w', 0.28),
    }),
  },
  {
    id: 'floresta', nome: 'Floresta', light: '#d3dfae', dark: '#46703f',
    svg: () => build({
      light: '#d3dfae', dark: '#46703f',
      defs: noise('f', '0.35 0.9', 3, '0 0 0 0 0.05  0 0 0 0 0.2  0 0 0 0 0.05  0 0 0 1.3 -0.45', 'fractalNoise', 6),
      over: layer('f', 0.45),
    }),
  },
  {
    id: 'areia', nome: 'Areia do deserto', light: '#f6e3b4', dark: '#d0954f',
    svg: () => build({
      light: '#f6e3b4', dark: '#d0954f',
      defs: noise('a', '0.6 0.14', 3, '0 0 0 0 0.5  0 0 0 0 0.3  0 0 0 0 0.1  0 0 0 1.2 -0.4', 'fractalNoise', 8),
      over: layer('a', 0.4),
    }),
  },
  {
    id: 'contraste', nome: 'Alto contraste', light: '#ffffff', dark: '#000000',
    svg: () => build({
      light: '#ffffff', dark: '#000000',
      defs: `<pattern id="h" width="0.25" height="0.25" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="0.06" height="0.25" fill="#ffffff" opacity="0.35"/></pattern>`,
      over: `<g fill="url(#h)">${darkRects()}</g>`,
    }),
  },
];

export const DEFAULT_BOARD = 'tema';
export const BOARD_IDS: string[] = BOARDS.map((b) => b.id);

export function getBoard(id: string | null | undefined): BoardDef {
  return BOARDS.find((b) => b.id === id) ?? BOARDS[0];
}
export function isBoardId(v: unknown): v is string {
  return typeof v === 'string' && BOARD_IDS.includes(v);
}

/** Valor CSS (`url("data:...")`) do modelo, ou null para o modelo "Cores do tema". */
export function boardCss(id: string): string | null {
  const b = getBoard(id);
  return b.svg ? `url("data:image/svg+xml,${encodeURIComponent(b.svg())}")` : null;
}
