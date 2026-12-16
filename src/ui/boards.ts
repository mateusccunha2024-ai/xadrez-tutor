// Coleção de tabuleiros ORIGINAIS (arte própria em SVG, sem copiar nenhum site).
// Cada modelo é UMA imagem 8x8 esticada no tabuleiro todo (variável --board-image), igual ao tema.
// a8 é casa clara; vale nas duas orientações.

import { COLECOES } from '../../server/src/economia/historia';
import { padrao8 } from './motivos';

export interface BoardDef {
  id: string;
  nome: string;
  /** Cores aproximadas, só para ícones e testes de contraste. */
  light: string;
  dark: string;
  /** SVG completo (viewBox 0 0 8 8) ou null = usa as cores do tema. */
  svg: (() => string) | null;
  /** Textura "cinema" gerada por scripts/arte/tabuleiros.py (public/boards/<id>.webp); vence o SVG. */
  foto?: boolean;
}

/** Tabuleiros com textura gerada (madeira marchetada e pedras); o SVG fica como reserva e para contraste. */
export const COM_FOTO = new Set(['classica', 'madeira', 'nogueira', 'bordo', 'mogno', 'marmore', 'marmore-verde', 'granito', 'ardosia', 'couro', 'pedra-sabao']);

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

/** Cores lisas, sem textura. */
const liso = (id: string, nome: string, light: string, dark: string): BoardDef => ({ id, nome, light, dark, svg: () => build({ light, dark }) });

/** Cores + uma camada própria (`def` com id "p") por cima. */
const desenho = (id: string, nome: string, light: string, dark: string, def: string): BoardDef =>
  ({ id, nome, light, dark, svg: () => build({ light, dark, defs: def, over: '<rect width="8" height="8" fill="url(#p)"/>' }) });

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
  {
    id: 'nogueira', nome: 'Nogueira', light: '#cdb08a', dark: '#6b4630',
    svg: () => build({
      light: '#cdb08a', dark: '#6b4630',
      defs: noise('g', '0.07 1.9', 3, '0 0 0 0 0.16  0 0 0 0 0.08  0 0 0 0 0.03  0 0 0 1.5 -0.5', 'fractalNoise', 21),
      over: layer('g', 0.5),
    }),
  },
  {
    id: 'bordo', nome: 'Bordo', light: '#f1dfbf', dark: '#d3b07d',
    svg: () => build({
      light: '#f1dfbf', dark: '#d3b07d',
      defs: noise('g', '0.5 0.04', 2, '0 0 0 0 0.45  0 0 0 0 0.3  0 0 0 0 0.12  0 0 0 1.1 -0.4', 'fractalNoise', 4),
      over: layer('g', 0.3),
    }),
  },
  {
    id: 'marmore-verde', nome: 'Mármore verde', light: '#e4e9df', dark: '#6f8a78',
    svg: () => build({
      light: '#e4e9df', dark: '#6f8a78',
      defs: noise('v', '0.09 0.06', 4, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3 0 0 0 -1.2', 'turbulence', 17)
        + noise('s', '0.2', 2, '0 0 0 0 0.08  0 0 0 0 0.16  0 0 0 0 0.1  0 0 0 0.9 -0.35', 'fractalNoise', 6),
      over: layer('v', 0.6) + layer('s', 0.25),
    }),
  },
  {
    id: 'granito', nome: 'Granito', light: '#b9bbbd', dark: '#5d6063',
    svg: () => build({
      light: '#b9bbbd', dark: '#5d6063',
      defs: noise('p', '2.2', 2, '0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0 0.09  0 0 0 2.2 -0.95', 'fractalNoise', 8)
        + noise('q', '1.7', 2, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2 -1.05', 'fractalNoise', 12),
      over: layer('p', 0.55) + layer('q', 0.35),
    }),
  },
  {
    id: 'vidro-azul', nome: 'Vidro fosco azul', light: '#dfeaf3', dark: '#7f9db8',
    svg: () => build({
      light: '#dfeaf3', dark: '#7f9db8',
      defs: `<linearGradient id="vb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#2c4c6a" stop-opacity="0.12"/></linearGradient>`
        + noise('f', '0.8', 2, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 -0.35', 'fractalNoise', 5),
      over: `<rect width="8" height="8" fill="url(#vb)"/>` + layer('f', 0.22),
    }),
  },
  {
    id: 'metal', nome: 'Metal escovado', light: '#cfd2d6', dark: '#6c7279',
    svg: () => build({
      light: '#cfd2d6', dark: '#6c7279',
      defs: noise('m', '0.012 0.9', 2, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.6', 'fractalNoise', 3)
        + noise('n', '0.01 0.7', 2, '0 0 0 0 0.05  0 0 0 0 0.06  0 0 0 0 0.08  0 0 0 1.4 -0.5', 'fractalNoise', 9),
      over: layer('m', 0.35) + layer('n', 0.3),
    }),
  },
  {
    id: 'couro', nome: 'Couro', light: '#d8bfa0', dark: '#7a553d',
    svg: () => build({
      light: '#d8bfa0', dark: '#7a553d',
      defs: noise('c', '0.65', 3, '0 0 0 0 0.18  0 0 0 0 0.1  0 0 0 0 0.05  0 0 0 1.8 -0.7', 'turbulence', 14),
      over: layer('c', 0.4) + `<rect x="0.12" y="0.12" width="7.76" height="7.76" fill="none" stroke="#f3e3c6" stroke-width="0.05" stroke-dasharray="0.18 0.12" opacity="0.55"/>`,
    }),
  },
  {
    id: 'linho', nome: 'Linho', light: '#eae3d3', dark: '#a89f8a',
    svg: () => build({
      light: '#eae3d3', dark: '#a89f8a',
      defs: `<pattern id="li" width="0.09" height="0.09" patternUnits="userSpaceOnUse"><path d="M0 0.045H0.09M0.045 0V0.09" stroke="#5f5644" stroke-width="0.014"/></pattern>`
        + noise('n', '0.9', 2, '0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.15  0 0 0 0.8 -0.3', 'fractalNoise', 2),
      over: `<rect width="8" height="8" fill="url(#li)" opacity="0.4"/>` + layer('n', 0.2),
    }),
  },
  {
    id: 'pedra-sabao', nome: 'Pedra-sabão', light: '#aab5ad', dark: '#566259',
    svg: () => build({
      light: '#aab5ad', dark: '#566259',
      defs: noise('s', '0.05', 3, '0 0 0 0 0.9  0 0 0 0 0.95  0 0 0 0 0.9  0 0 0 1.4 -0.5', 'fractalNoise', 31)
        + noise('t', '0.25 0.04', 2, '0 0 0 0 0.1  0 0 0 0 0.15  0 0 0 0 0.12  0 0 0 1.2 -0.5', 'fractalNoise', 19),
      over: layer('s', 0.3) + layer('t', 0.2),
    }),
  },
  {
    id: 'noite-profunda', nome: 'Noite profunda', light: '#8d9ab5', dark: '#2a3350',
    svg: () => build({
      light: '#8d9ab5', dark: '#2a3350',
      defs: `<radialGradient id="nv" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#0b1020" stop-opacity="0"/><stop offset="1" stop-color="#0b1020" stop-opacity="0.28"/></radialGradient>`
        + noise('e', '1.1', 2, '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.4 -1.45', 'fractalNoise', 27),
      over: `<rect width="8" height="8" fill="url(#nv)"/>` + layer('e', 0.5),
    }),
  },
  liso('limao', 'Limão', '#f4f8d8', '#8bc53f'),
  liso('tangerina', 'Tangerina', '#fff0d6', '#e8873a'),
  liso('relva', 'Relva', '#ececd4', '#4f8a4a'),
  liso('uva', 'Uva', '#efe8fa', '#7e57b8'),
  liso('chiclete', 'Chiclete', '#fdeaf2', '#e06c9f'),
  liso('mel', 'Mel', '#fff3c4', '#d49a17'),
  liso('anil', 'Anil', '#e3edff', '#2f62d6'),
  liso('rubro-negro', 'Rubro-negro', '#c8202e', '#1c1a1d'),
  {
    id: 'mogno', nome: 'Mogno', light: '#e8b98f', dark: '#7e2f1f',
    svg: () => build({
      light: '#e8b98f', dark: '#7e2f1f',
      defs: noise('g', '0.09 2.2', 3, '0 0 0 0 0.2  0 0 0 0 0.04  0 0 0 0 0.02  0 0 0 1.6 -0.55', 'fractalNoise', 13),
      over: layer('g', 0.5),
    }),
  },
  {
    id: 'listrado', nome: 'Listrado', light: '#e9edf2', dark: '#5c6f8c',
    svg: () => build({
      light: '#e9edf2', dark: '#5c6f8c',
      defs: `<pattern id="ls" width="0.2" height="0.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="0.08" height="0.2" fill="#24304a" opacity="0.14"/></pattern>`,
      over: `<rect width="8" height="8" fill="url(#ls)"/>`,
    }),
  },
  // ---------- tabuleiros dos baús (ids bx-*) ----------
  liso('bx-menta', 'Menta', '#eafaf2', '#5fbf97'),
  liso('bx-pessego', 'Pêssego', '#fff1e6', '#ee9a76'),
  liso('bx-oliva', 'Oliveira', '#f0f0d8', '#86894a'),
  liso('bx-jeans', 'Jeans', '#dde8f2', '#466a96'),
  liso('bx-cafe', 'Café com leite', '#f3e6d4', '#96705a'),
  liso('bx-lavanda', 'Lavanda', '#f2eefb', '#9a8ccf'),
  desenho('bx-xadrez', 'Toalha xadrez', '#fbeeee', '#c44a4a', `<pattern id="p" width="0.5" height="0.5" patternUnits="userSpaceOnUse"><rect width="0.25" height="0.5" fill="#7d1d1d" opacity="0.16"/><rect width="0.5" height="0.25" fill="#7d1d1d" opacity="0.16"/></pattern>`),
  desenho('bx-ondas', 'Ondas', '#e4f6fb', '#3d8fae', `<pattern id="p" width="1" height="0.34" patternUnits="userSpaceOnUse"><path d="M0 .17q.25 -.14 .5 0t.5 0" fill="none" stroke="#fff" stroke-width=".05" opacity="0.45"/></pattern>`),
  desenho('bx-pontilhado', 'Pontilhado', '#fdf5e1', '#c08a2e', `<pattern id="p" width="0.25" height="0.25" patternUnits="userSpaceOnUse"><circle cx=".125" cy=".125" r=".045" fill="#5a3d0a" opacity="0.28"/></pattern>`),
  desenho('bx-circuito', 'Circuito', '#cfe9dc', '#1e5c48', `<pattern id="p" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M.1 .3h.35l.2 .2h.3M.5 .9V.7l.15 -.15" fill="none" stroke="#8dffc8" stroke-width=".035" opacity="0.55"/><circle cx=".1" cy=".3" r=".055" fill="#8dffc8" opacity="0.6"/><circle cx=".95" cy=".5" r=".055" fill="#8dffc8" opacity="0.6"/></pattern>`),
  desenho('bx-vitral', 'Vitral', '#fdeccb', '#7a3f8f', `<pattern id="p" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 0L.5 .5 1 0z" fill="#e8504f" opacity=".28"/><path d="M0 1L.5 .5 1 1z" fill="#2f7fd0" opacity=".28"/><path d="M0 0L1 1M1 0L0 1" stroke="#2a1a35" stroke-width=".025" opacity=".5"/></pattern>`),
  desenho('bx-favo', 'Favo de mel', '#fff0b8', '#c9861a', `<pattern id="p" width="0.6" height="0.346" patternUnits="userSpaceOnUse"><path d="M0 .173L.1 0H.3L.4 .173 .3 .346H.1zM.4 .173H.6" fill="none" stroke="#6b4203" stroke-width=".025" opacity=".4"/></pattern>`),
  desenho('bx-aurora', 'Aurora boreal', '#b9d8e6', '#223a5e', `<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3dffb0" stop-opacity=".45"/><stop offset=".5" stop-color="#4aa8ff" stop-opacity=".12"/><stop offset="1" stop-color="#b45cff" stop-opacity=".45"/></linearGradient>`),
  desenho('bx-ouro-vivo', 'Ouro vivo', '#fff2bf', '#8a6308', `<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".4"/><stop offset=".45" stop-color="#ffd23f" stop-opacity=".25"/><stop offset=".7" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#3b2500" stop-opacity=".25"/></linearGradient>`),
  // ---------- coleções históricas ----------
  ...COLECOES.flatMap((c) => c.tabuleiros.map(([slug, , nome, light, dark, motivo, cor]) => desenho(`bx-${c.id}-${slug}`, nome, light, dark, padrao8(motivo, cor)))),
];

for (const b of BOARDS) if (COM_FOTO.has(b.id)) b.foto = true;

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
  if (b.foto) return `url("${(import.meta.env?.BASE_URL ?? '/')}boards/${b.id}.webp")`;
  return b.svg ? `url("data:image/svg+xml,${encodeURIComponent(b.svg())}")` : null;
}
