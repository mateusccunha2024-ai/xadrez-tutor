// Temas de cores do app. Cada tema troca os tokens de cor (tokens.css) e as casas do tabuleiro.
// A escolha fica salva nas configurações do aparelho (platform/settings).

export type ThemeId =
  | 'escuro' | 'claro' | 'madeira' | 'azul' | 'contraste'
  | 'aurora' | 'floresta' | 'poente' | 'neon' | 'menta' | 'areia' | 'sakura'
  | 'clube' | 'recreio' | 'estudio';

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

export type AcessoTema = 'gratis' | 'loja';

export interface Theme {
  id: ThemeId; nome: string; scheme: 'dark' | 'light'; palette: Palette;
  /** 'gratis' vem com o app; 'loja' será vendido na Loja (etapa M4). Por enquanto todos são selecionáveis. */
  acesso: AcessoTema;
  /** Preço sugerido em moedas (só para temas da loja). O preço oficial vem do servidor. */
  preco?: number;
}

const MV_DARK = { 'mv-otimo': '#2fd6c4', 'mv-bom': '#6fcf6f', 'mv-imprecisao': '#f2d541', 'mv-erro': '#f29a3a', 'mv-capivarada': '#f2564f', 'mv-ink': '#11141a' };
const MV_LIGHT = { 'mv-otimo': '#0b7d71', 'mv-bom': '#2a7d36', 'mv-imprecisao': '#8a6d00', 'mv-erro': '#b35a00', 'mv-capivarada': '#c42b24', 'mv-ink': '#ffffff' };

export const THEMES: Theme[] = [
  {
    id: 'escuro', acesso: 'gratis', nome: 'Escuro', scheme: 'dark',
    palette: {
      bg: '#15171c', surface: '#1e2128', 'surface-2': '#272b34', 'surface-3': '#323744', border: '#3a4050',
      text: '#eceef2', 'text-muted': '#aab0bd', 'text-on-accent': '#0b1a0e',
      accent: '#5fcf73', 'accent-strong': '#3fae55', 'accent-soft': '#1d3a27',
      danger: '#f2564f', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#f0d9b5', 'board-dark': '#b58863',
    },
  },
  {
    id: 'claro', acesso: 'gratis', nome: 'Claro', scheme: 'light',
    palette: {
      bg: '#f4f5f7', surface: '#ffffff', 'surface-2': '#eceef2', 'surface-3': '#dfe2e8', border: '#c5cad4',
      text: '#16181d', 'text-muted': '#4d5462', 'text-on-accent': '#ffffff',
      accent: '#1e7a34', 'accent-strong': '#17632a', 'accent-soft': '#dbf1e1',
      danger: '#c42b24', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#eeeed2', 'board-dark': '#769656',
    },
  },
  {
    id: 'madeira', acesso: 'gratis', nome: 'Madeira', scheme: 'dark',
    palette: {
      bg: '#1c1612', surface: '#271f19', 'surface-2': '#322820', 'surface-3': '#3e3228', border: '#4f4033',
      text: '#f3ebe1', 'text-muted': '#c4b4a2', 'text-on-accent': '#1c1209',
      accent: '#e0a458', 'accent-strong': '#c8893c', 'accent-soft': '#3d2c1a',
      danger: '#f2645a', focus: '#9cc9ff', ...MV_DARK,
      'board-light': '#e8c99b', 'board-dark': '#a6784a',
    },
  },
  {
    id: 'azul', acesso: 'gratis', nome: 'Azul', scheme: 'dark',
    palette: {
      bg: '#0f1624', surface: '#162033', 'surface-2': '#1d2a42', 'surface-3': '#263552', border: '#33456a',
      text: '#e8eef8', 'text-muted': '#a6b4cc', 'text-on-accent': '#06142a',
      accent: '#5aa9ff', 'accent-strong': '#3a8ee8', 'accent-soft': '#16304f',
      danger: '#f2564f', focus: '#ffd166', ...MV_DARK,
      'board-light': '#dee3e6', 'board-dark': '#8ca2ad',
    },
  },
  {
    id: 'contraste', acesso: 'gratis', nome: 'Alto contraste', scheme: 'dark',
    palette: {
      bg: '#000000', surface: '#0d0d0d', 'surface-2': '#1a1a1a', 'surface-3': '#262626', border: '#8a8a8a',
      text: '#ffffff', 'text-muted': '#d9d9d9', 'text-on-accent': '#000000',
      accent: '#ffd400', 'accent-strong': '#ffe14d', 'accent-soft': '#332b00',
      danger: '#ff6b6b', focus: '#00e5ff', ...MV_DARK,
      'board-light': '#ffffff', 'board-dark': '#5e5e5e',
    },
  },
  {
    id: 'aurora', acesso: 'loja', preco: 300, nome: 'Aurora', scheme: 'dark',
    palette: {
      bg: '#17122b', surface: '#211a3c', 'surface-2': '#2b2350', 'surface-3': '#372d63', border: '#4b3f82',
      text: '#f1edff', 'text-muted': '#bdb4e0', 'text-on-accent': '#1a0f3a',
      accent: '#b69cff', 'accent-strong': '#9a7df0', 'accent-soft': '#2f2561',
      danger: '#ff6f7a', focus: '#7fe3ff', ...MV_DARK,
      'board-light': '#e4dcf7', 'board-dark': '#7d6bb8',
    },
  },
  {
    id: 'floresta', acesso: 'loja', preco: 300, nome: 'Floresta', scheme: 'dark',
    palette: {
      bg: '#0f1a14', surface: '#16241c', 'surface-2': '#1d3026', 'surface-3': '#273e32', border: '#3a5a49',
      text: '#e9f3ec', 'text-muted': '#a9c4b3', 'text-on-accent': '#07170d',
      accent: '#7ddc8e', 'accent-strong': '#55c26b', 'accent-soft': '#1b3a27',
      danger: '#ff6b60', focus: '#ffd66b', ...MV_DARK,
      'board-light': '#e3ecd0', 'board-dark': '#5f8a52',
    },
  },
  {
    id: 'poente', acesso: 'loja', preco: 400, nome: 'Poente', scheme: 'dark',
    palette: {
      bg: '#1f1220', surface: '#2c1a2d', 'surface-2': '#392239', 'surface-3': '#482c47', border: '#68405f',
      text: '#fff0ec', 'text-muted': '#ddbfc4', 'text-on-accent': '#2a0f12',
      accent: '#ff8f6b', 'accent-strong': '#f06f48', 'accent-soft': '#4a2430',
      danger: '#ff6b7d', focus: '#8fd8ff', ...MV_DARK,
      'board-light': '#f6d9c4', 'board-dark': '#c2667a',
    },
  },
  {
    id: 'neon', acesso: 'loja', preco: 500, nome: 'Neon', scheme: 'dark',
    palette: {
      bg: '#080b14', surface: '#0f1424', 'surface-2': '#161c33', 'surface-3': '#1f2745', border: '#34407a',
      text: '#eef3ff', 'text-muted': '#aab6e0', 'text-on-accent': '#04120f',
      accent: '#2ff0c8', 'accent-strong': '#14d4ad', 'accent-soft': '#0b3a3a',
      danger: '#ff5c8a', focus: '#ffe14d', ...MV_DARK,
      'board-light': '#c9d4f5', 'board-dark': '#3f4f9a',
    },
  },
  {
    id: 'menta', acesso: 'loja', preco: 300, nome: 'Menta', scheme: 'light',
    palette: {
      bg: '#eef8f4', surface: '#ffffff', 'surface-2': '#e1f1ea', 'surface-3': '#cfe6dc', border: '#a9cbbd',
      text: '#10231c', 'text-muted': '#3f5a4f', 'text-on-accent': '#ffffff',
      accent: '#0f7a62', 'accent-strong': '#0b6350', 'accent-soft': '#d2efe5',
      danger: '#c42b24', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#e6f4ee', 'board-dark': '#5fa78f',
    },
  },
  {
    id: 'areia', acesso: 'loja', preco: 300, nome: 'Areia', scheme: 'light',
    palette: {
      bg: '#f7f1e6', surface: '#fffdf8', 'surface-2': '#efe5d2', 'surface-3': '#e3d5ba', border: '#c9b78f',
      text: '#2a2114', 'text-muted': '#5e4f35', 'text-on-accent': '#ffffff',
      accent: '#9a5a12', 'accent-strong': '#7f4809', 'accent-soft': '#f3e2c4',
      danger: '#b3261e', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#f3e6c8', 'board-dark': '#c19a5b',
    },
  },
  {
    id: 'sakura', acesso: 'loja', preco: 400, nome: 'Sakura', scheme: 'light',
    palette: {
      bg: '#fdf1f5', surface: '#ffffff', 'surface-2': '#f9e1ea', 'surface-3': '#f2cddb', border: '#d9a5b9',
      text: '#2b1520', 'text-muted': '#6b3d52', 'text-on-accent': '#ffffff',
      accent: '#b01e5c', 'accent-strong': '#8f154a', 'accent-soft': '#f9d9e6',
      danger: '#b3261e', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#fbe8ef', 'board-dark': '#d58aa8',
    },
  },
  // Temas que acompanham os estilos visuais (estilos.ts).
  {
    id: 'clube', acesso: 'gratis', nome: 'Clube', scheme: 'dark',
    palette: {
      bg: '#0b1712', surface: '#13241c', 'surface-2': '#1a3026', 'surface-3': '#233b30', border: '#35503f',
      text: '#f1ecdf', 'text-muted': '#b4bda9', 'text-on-accent': '#1a1408',
      accent: '#d9b96a', 'accent-strong': '#c4a24f', 'accent-soft': '#2c2a17',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#e9dcc0', 'board-dark': '#7e9a7a',
    },
  },
  {
    id: 'recreio', acesso: 'gratis', nome: 'Recreio', scheme: 'light',
    palette: {
      bg: '#fff8e8', surface: '#ffffff', 'surface-2': '#fdf0c8', 'surface-3': '#f6e2a6', border: '#24304a',
      text: '#24304a', 'text-muted': '#4f5b73', 'text-on-accent': '#ffffff',
      accent: '#2a62cc', 'accent-strong': '#1f4fa8', 'accent-soft': '#dde8fb',
      danger: '#c42b24', focus: '#b8420a', ...MV_LIGHT,
      'board-light': '#fdf0c8', 'board-dark': '#58b36a',
    },
  },
  {
    id: 'estudio', acesso: 'gratis', nome: 'Estúdio', scheme: 'light',
    palette: {
      bg: '#ffffff', surface: '#f5f6f8', 'surface-2': '#eceef2', 'surface-3': '#dfe2e8', border: '#d4d7de',
      text: '#0e0f12', 'text-muted': '#555a64', 'text-on-accent': '#ffffff',
      accent: '#1f4dff', 'accent-strong': '#1238cc', 'accent-soft': '#e8edff',
      danger: '#c42b24', focus: '#1238cc', ...MV_LIGHT,
      'board-light': '#eceff4', 'board-dark': '#8a94a8',
    },
  },
];

export const DEFAULT_THEME: ThemeId = 'escuro';

export function getTheme(id: string | undefined | null): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** Temas grátis e temas da loja (para a tela de Loja da etapa M4). */
export function temasPorAcesso(acesso: AcessoTema): Theme[] {
  return THEMES.filter((t) => t.acesso === acesso);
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
