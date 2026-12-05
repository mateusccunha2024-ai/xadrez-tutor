// Temas de cores do app. Cada tema troca os tokens de cor (tokens.css) e as casas do tabuleiro.
// A escolha fica salva nas configurações do aparelho (platform/settings).

export type ThemeId = 'escuro' | 'claro' | 'madeira' | 'azul' | 'contraste';

export interface Palette {
  bg: string; surface: string; 'surface-2': string; 'surface-3': string; border: string;
  text: string; 'text-muted': string; 'text-on-accent': string;
  accent: string; 'accent-strong': string; 'accent-soft': string;
  danger: string; focus: string;
  'mv-otimo': string; 'mv-bom': string; 'mv-imprecisao': string; 'mv-erro': string; 'mv-capivarada': string;
  /** Texto sobre as cores de lance (selos). */
  'mv-ink': string;
  'board-light': string; 'board-dark': string;
}

export interface Theme { id: ThemeId; nome: string; scheme: 'dark' | 'light'; palette: Palette }

const MV_DARK = { 'mv-otimo': '#2fd6c4', 'mv-bom': '#6fcf6f', 'mv-imprecisao': '#f2d541', 'mv-erro': '#f29a3a', 'mv-capivarada': '#f2564f', 'mv-ink': '#11141a' };
const MV_LIGHT = { 'mv-otimo': '#0b7d71', 'mv-bom': '#2a7d36', 'mv-imprecisao': '#8a6d00', 'mv-erro': '#b35a00', 'mv-capivarada': '#c42b24', 'mv-ink': '#ffffff' };

export const THEMES: Theme[] = [
  {
    id: 'escuro', nome: 'Escuro', scheme: 'dark',
    palette: {
      bg: '#15171c', surface: '#1e2128', 'surface-2': '#272b34', 'surface-3': '#323744', border: '#3a4050',
      text: '#eceef2', 'text-muted': '#aab0bd', 'text-on-accent': '#0b1a0e',
      accent: '#5fcf73', 'accent-strong': '#3fae55', 'accent-soft': '#1d3a27',
      danger: '#f2564f', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#f0d9b5', 'board-dark': '#b58863',
    },
  },
  {
    id: 'claro', nome: 'Claro', scheme: 'light',
    palette: {
      bg: '#f4f5f7', surface: '#ffffff', 'surface-2': '#eceef2', 'surface-3': '#dfe2e8', border: '#c5cad4',
      text: '#16181d', 'text-muted': '#4d5462', 'text-on-accent': '#ffffff',
      accent: '#1e7a34', 'accent-strong': '#17632a', 'accent-soft': '#dbf1e1',
      danger: '#c42b24', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#eeeed2', 'board-dark': '#769656',
    },
  },
  {
    id: 'madeira', nome: 'Madeira', scheme: 'dark',
    palette: {
      bg: '#1c1612', surface: '#271f19', 'surface-2': '#322820', 'surface-3': '#3e3228', border: '#4f4033',
      text: '#f3ebe1', 'text-muted': '#c4b4a2', 'text-on-accent': '#1c1209',
      accent: '#e0a458', 'accent-strong': '#c8893c', 'accent-soft': '#3d2c1a',
      danger: '#f2645a', focus: '#9cc9ff', ...MV_DARK,
      'board-light': '#e8c99b', 'board-dark': '#a6784a',
    },
  },
  {
    id: 'azul', nome: 'Azul', scheme: 'dark',
    palette: {
      bg: '#0f1624', surface: '#162033', 'surface-2': '#1d2a42', 'surface-3': '#263552', border: '#33456a',
      text: '#e8eef8', 'text-muted': '#a6b4cc', 'text-on-accent': '#06142a',
      accent: '#5aa9ff', 'accent-strong': '#3a8ee8', 'accent-soft': '#16304f',
      danger: '#f2564f', focus: '#ffd166', ...MV_DARK,
      'board-light': '#dee3e6', 'board-dark': '#8ca2ad',
    },
  },
  {
    id: 'contraste', nome: 'Alto contraste', scheme: 'dark',
    palette: {
      bg: '#000000', surface: '#0d0d0d', 'surface-2': '#1a1a1a', 'surface-3': '#262626', border: '#8a8a8a',
      text: '#ffffff', 'text-muted': '#d9d9d9', 'text-on-accent': '#000000',
      accent: '#ffd400', 'accent-strong': '#ffe14d', 'accent-soft': '#332b00',
      danger: '#ff6b6b', focus: '#00e5ff', ...MV_DARK,
      'board-light': '#ffffff', 'board-dark': '#5e5e5e',
    },
  },
];

export const DEFAULT_THEME: ThemeId = 'escuro';

export function getTheme(id: string | undefined | null): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && THEMES.some((t) => t.id === v);
}

/* ---------- contraste WCAG (lógica pura, usada nos testes) ---------- */
function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * Casas do tabuleiro como UMA imagem SVG 8x8 esticada no tabuleiro todo.
 * (Gradiente repetido em blocos acumula arredondamento em alguns aparelhos e as casas "escorregam".)
 * a8 clara no canto de cima à esquerda; vale nas duas orientações.
 */
export function boardImage(light: string, dark: string): string {
  let rects = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) rects += `<rect x="${c}" y="${r}" width="1" height="1"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect width="8" height="8" fill="${light}"/><g fill="${dark}">${rects}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Aplica o tema na página: variáveis CSS, color-scheme e cor da barra do sistema. */
export function applyTheme(id: string | undefined | null, doc: Document = document): Theme {
  const t = getTheme(id);
  const root = doc.documentElement;
  for (const [k, v] of Object.entries(t.palette)) root.style.setProperty(`--${k}`, v);
  root.style.setProperty('--board-image', boardImage(t.palette['board-light'], t.palette['board-dark']));
  root.style.colorScheme = t.scheme;
  root.dataset.theme = t.id;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.palette.bg);
  return t;
}
