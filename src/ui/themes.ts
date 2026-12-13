// Temas de cores do app. Cada tema troca os tokens de cor (tokens.css) e as casas do tabuleiro.
// A escolha fica salva nas configurações do aparelho (platform/settings).

export type ThemeId =
  | 'escuro' | 'claro' | 'madeira' | 'azul' | 'contraste'
  | 'aurora' | 'floresta' | 'poente' | 'neon' | 'menta' | 'areia' | 'sakura'
  | 'clube' | 'recreio' | 'estudio'
  | 'grafite' | 'carvao' | 'ardosia' | 'musgo' | 'pergaminho' | 'nevoa'
  | 'rubi' | 'escarlate' | 'cereja' | 'bordo' | 'vinho' | 'marsala';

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
  /** Cor oferecida em "Cor da interface", quando difere do destaque usado no próprio tema. */
  destaque?: string;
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
      bg: '#101614', surface: '#18221e', 'surface-2': '#1f2b26', 'surface-3': '#28352f', border: '#35503f',
      text: '#f1ecdf', 'text-muted': '#b4bda9', 'text-on-accent': '#1a1408',
      accent: '#c8b183', 'accent-strong': '#b39d6e', 'accent-soft': '#2a2a1f',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#e9dcc0', 'board-dark': '#8a9a86',
    },
  },
  {
    id: 'recreio', acesso: 'gratis', nome: 'Recreio', scheme: 'light',
    palette: {
      bg: '#f7f4ee', surface: '#ffffff', 'surface-2': '#f3ead3', 'surface-3': '#e9dcb8', border: '#24304a',
      text: '#24304a', 'text-muted': '#4f5b73', 'text-on-accent': '#ffffff',
      accent: '#4f6b98', 'accent-strong': '#3f5a84', 'accent-soft': '#e3e8f1',
      danger: '#c42b24', focus: '#b8420a', ...MV_LIGHT,
      'board-light': '#f3ead3', 'board-dark': '#86a58a',
    },
  },
  {
    id: 'estudio', acesso: 'gratis', nome: 'Estúdio', scheme: 'light',
    palette: {
      bg: '#ffffff', surface: '#f5f6f8', 'surface-2': '#eceef2', 'surface-3': '#dfe2e8', border: '#d4d7de',
      text: '#0e0f12', 'text-muted': '#555a64', 'text-on-accent': '#ffffff',
      accent: '#44598c', 'accent-strong': '#384a76', 'accent-soft': '#e7eaf2',
      danger: '#c42b24', focus: '#1238cc', ...MV_LIGHT,
      'board-light': '#eceff4', 'board-dark': '#8a94a8',
    },
  },
  // Temas sólidos (cores chapadas, sem brilho), pares do estilo "Sólido".
  {
    id: 'grafite', acesso: 'gratis', nome: 'Grafite', scheme: 'dark',
    palette: {
      bg: '#262522', surface: '#302e2b', 'surface-2': '#3a3835', 'surface-3': '#45423f', border: '#4d4a46',
      text: '#eeeeec', 'text-muted': '#b3b1ac', 'text-on-accent': '#11160a',
      accent: '#8a9a5b', 'accent-strong': '#76864a', 'accent-soft': '#323723',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#dcd8cc', 'board-dark': '#7d8f6a',
    },
  },
  {
    id: 'carvao', acesso: 'gratis', nome: 'Carvão', scheme: 'dark',
    palette: {
      bg: '#1e1f22', surface: '#2a2b2f', 'surface-2': '#34363b', 'surface-3': '#3f4147', border: '#4a4c53',
      text: '#ececef', 'text-muted': '#aeb1b8', 'text-on-accent': '#0c121b',
      accent: '#6c8ebf', 'accent-strong': '#5a7bab', 'accent-soft': '#26303f',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#d5d9e0', 'board-dark': '#6c7f9c',
    },
  },
  {
    id: 'ardosia', acesso: 'gratis', nome: 'Ardósia', scheme: 'dark',
    palette: {
      bg: '#2b3138', surface: '#353c44', 'surface-2': '#3f474f', 'surface-3': '#4a535c', border: '#566069',
      text: '#ecefef', 'text-muted': '#b2bbbd', 'text-on-accent': '#0d1a15',
      accent: '#8fb3a3', 'accent-strong': '#7aa090', 'accent-soft': '#2f4039',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#d3dcd8', 'board-dark': '#70897f',
    },
  },
  {
    id: 'musgo', acesso: 'gratis', nome: 'Musgo', scheme: 'dark',
    palette: {
      bg: '#26302a', surface: '#2f3b33', 'surface-2': '#39463d', 'surface-3': '#445248', border: '#506055',
      text: '#eeeee6', 'text-muted': '#b5bcae', 'text-on-accent': '#1a1405',
      accent: '#b9a36b', 'accent-strong': '#a48f58', 'accent-soft': '#3b3826',
      danger: '#f2645a', focus: '#8ec5ff', ...MV_DARK,
      'board-light': '#dcd6bd', 'board-dark': '#7a8b6a',
    },
  },
  {
    id: 'pergaminho', acesso: 'gratis', nome: 'Pergaminho', scheme: 'light',
    palette: {
      bg: '#efe9dd', surface: '#f8f4ec', 'surface-2': '#e7dfd0', 'surface-3': '#ddd3c0', border: '#c9bea8',
      text: '#2b2a26', 'text-muted': '#5e5a50', 'text-on-accent': '#ffffff',
      accent: '#5c7a41', 'accent-strong': '#4b6535', 'accent-soft': '#e1e8d6',
      danger: '#c42b24', focus: '#1f4fa8', ...MV_LIGHT,
      'board-light': '#f1e7cf', 'board-dark': '#8f9f78',
    },
  },
  {
    id: 'nevoa', acesso: 'gratis', nome: 'Névoa', scheme: 'light',
    palette: {
      bg: '#e8eaed', surface: '#f6f7f8', 'surface-2': '#dfe2e6', 'surface-3': '#d3d7dc', border: '#c3c8cf',
      text: '#22262b', 'text-muted': '#565d66', 'text-on-accent': '#ffffff',
      accent: '#4d6b8a', 'accent-strong': '#3d5a78', 'accent-soft': '#dde5ee',
      danger: '#c42b24', focus: '#1f4fa8', ...MV_LIGHT,
      'board-light': '#e4e8ee', 'board-dark': '#8497ad',
    },
  },
  // Vermelhos e bordôs.
  {
    id: 'rubi', acesso: 'gratis', nome: 'Rubi', scheme: 'dark',
    palette: {
      bg: '#1a0a0c', surface: '#261013', 'surface-2': '#32161a', 'surface-3': '#3f1c22', border: '#5e2a33',
      text: '#fbeaec', 'text-muted': '#d4abb0', 'text-on-accent': '#1c0004',
      accent: '#ff4a5c', 'accent-strong': '#f2364a', 'accent-soft': '#401219',
      danger: '#ff9d8a', focus: '#ffd166', ...MV_DARK,
      'board-light': '#f4d9da', 'board-dark': '#a63a46',
    },
  },
  {
    id: 'escarlate', acesso: 'gratis', nome: 'Vermelho vivo', scheme: 'dark', destaque: '#e5001f',
    palette: {
      bg: '#a30014', surface: '#2b0509', 'surface-2': '#3a090f', 'surface-3': '#4a0d15', border: '#e0455a',
      text: '#ffffff', 'text-muted': '#ffd5d8', 'text-on-accent': '#2a0a00',
      accent: '#ffd166', 'accent-strong': '#f0bc45', 'accent-soft': '#4a1c0e',
      danger: '#ffc2bb', focus: '#ffffff', ...MV_DARK,
      'board-light': '#ffe0de', 'board-dark': '#c22a35',
    },
  },
  {
    id: 'cereja', acesso: 'loja', preco: 300, nome: 'Cereja', scheme: 'light',
    palette: {
      bg: '#fff0f1', surface: '#ffffff', 'surface-2': '#fde0e3', 'surface-3': '#f9cbd0', border: '#e39aa3',
      text: '#2e0b10', 'text-muted': '#74343d', 'text-on-accent': '#ffffff',
      accent: '#cc0d2c', 'accent-strong': '#a80b25', 'accent-soft': '#fcdde2',
      danger: '#a8180f', focus: '#1559b3', ...MV_LIGHT,
      'board-light': '#fce9ea', 'board-dark': '#c9545f',
    },
  },
  {
    id: 'bordo', acesso: 'gratis', nome: 'Bordô', scheme: 'dark', destaque: '#8e1b3c',
    palette: {
      bg: '#2a0712', surface: '#3a0c1b', 'surface-2': '#481225', 'surface-3': '#561830', border: '#7a2a45',
      text: '#fbeaf0', 'text-muted': '#dcb2c0', 'text-on-accent': '#2a0712',
      accent: '#f08ca6', 'accent-strong': '#e07591', 'accent-soft': '#561a30',
      danger: '#ff9d8a', focus: '#ffd166', ...MV_DARK,
      'board-light': '#f2dde2', 'board-dark': '#8e3a52',
    },
  },
  {
    id: 'vinho', acesso: 'loja', preco: 300, nome: 'Vinho', scheme: 'dark', destaque: '#7b1f45',
    palette: {
      bg: '#17070d', surface: '#230b14', 'surface-2': '#2e101c', 'surface-3': '#3a1524', border: '#5a2438',
      text: '#f7e9ee', 'text-muted': '#cba9b4', 'text-on-accent': '#1f1405',
      accent: '#d9b36c', 'accent-strong': '#c49d55', 'accent-soft': '#3a2618',
      danger: '#ff8a7a', focus: '#9cc9ff', ...MV_DARK,
      'board-light': '#e9d8c4', 'board-dark': '#7b3a55',
    },
  },
  {
    id: 'marsala', acesso: 'loja', preco: 400, nome: 'Marsala', scheme: 'light', destaque: '#7d1f2e',
    palette: {
      bg: '#f7eeee', surface: '#fffafa', 'surface-2': '#efdfe0', 'surface-3': '#e5ced0', border: '#c79a9f',
      text: '#2c1014', 'text-muted': '#66393f', 'text-on-accent': '#ffffff',
      accent: '#7d1f2e', 'accent-strong': '#641724', 'accent-soft': '#f0d8db',
      danger: '#b3261e', focus: '#1f4fa8', ...MV_LIGHT,
      'board-light': '#f3e4dc', 'board-dark': '#a4606a',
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

/* ---------- "Fundo do app" e "Cor da interface" separados ---------- */
/** A cor que o tema oferece como destaque (amostra em "Cor da interface"). */
export const corDeDestaque = (t: Theme): string => t.destaque ?? t.palette.accent;

/** Mistura a com b; p = quanto entra de b (0 a 1). */
export function misturar(a: string, b: string, p: number): string {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  return '#' + [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - p) + ((y >> s) & 255) * p).toString(16).padStart(2, '0')).join('');
}

/** Muda só a luminosidade (HSL), para o vermelho continuar vivo em vez de virar rosa acinzentado. p: 0 = a cor, 1 = branco ou preto. */
export function clarear(hex: string, claro: boolean, p: number): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [16, 8, 0].map((s) => ((n >> s) & 255) / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const l = (max + min) / 2, d = max - min;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const nl = l + ((claro ? 1 : 0) - l) * p;
  const c = (1 - Math.abs(2 * nl - 1)) * sat;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
  return '#' + rgb.map((v) => Math.round((v + nl - c / 2) * 255).toString(16).padStart(2, '0')).join('');
}

/**
 * Paleta do fundo com o destaque de outro tema. Ajusta o contraste sozinho:
 * a cor clareia ou escurece até ler bem no fundo, e o texto sobre ela fica preto ou branco (AA).
 */
export function paletaCombinada(fundo: Theme, destaque: Theme): Palette {
  const p = fundo.palette;
  if (fundo.id === destaque.id && !destaque.destaque) return p;
  const alvo = contrast('#ffffff', p.bg) > contrast('#000000', p.bg) ? '#ffffff' : '#000000';
  const base = corDeDestaque(destaque);
  let accent = base;
  for (let i = 1; i <= 20 && !(contrast(accent, p.bg) >= 4.5 && contrast(accent, p.surface) >= 4.5 && contrast(accent, p['surface-2']) >= 3); i++) accent = clarear(base, alvo === '#ffffff', i / 20);
  const on = contrast('#ffffff', accent) >= contrast('#000000', accent) ? '#ffffff' : '#000000';
  const forte = misturar(accent, on === '#ffffff' ? '#000000' : '#ffffff', 0.12);
  let q = 0.2;
  while (q > 0 && (contrast(accent, misturar(p.surface, accent, q)) < 3 || contrast(p.text, misturar(p.surface, accent, q)) < 4.5)) q -= 0.02;
  return { ...p, accent, 'accent-strong': forte, 'accent-soft': misturar(p.surface, accent, Math.max(q, 0)), 'text-on-accent': on };
}

/** Aplica na página o fundo e a cor da interface: variáveis CSS, color-scheme e cor da barra do sistema. */
export function applyTheme(id: string | undefined | null, doc: Document = document, destaque: string | undefined | null = id): Theme {
  const t = getTheme(id);
  const root = doc.documentElement;
  const palette = paletaCombinada(t, getTheme(destaque ?? t.id));
  for (const [k, v] of Object.entries(palette)) root.style.setProperty(`--${k}`, v);
  root.style.setProperty('--board-image', boardImage(t.palette['board-light'], t.palette['board-dark']));
  root.style.colorScheme = t.scheme;
  root.dataset.theme = t.id;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.palette.bg);
  return t;
}
