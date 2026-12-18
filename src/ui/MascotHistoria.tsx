// Peças históricas do Clever Hans e molduras: desenhos simples em SVG (caixa 256x256, a mesma de MascotAcessorios).
// Roupas e acessórios são PLACEHOLDERS até chegarem as ilustrações (ver docs/PROMPTS-HISTORICOS.md):
// salve o PNG/WebP em public/hans-hist/<ref>.webp e inclua o ref em COM_ARTE.
import { COLECOES, type EstiloMoldura, type Forma } from '../../server/src/economia/historia';

const COM_ARTE: readonly string[] = [];
const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

function moldura(estilo: EstiloMoldura, a: string, b: string) {
  const anel = (r: number, cor: string, w: number, dash?: string) => <circle cx="128" cy="128" r={r} fill="none" stroke={cor} stroke-width={w} stroke-dasharray={dash} />;
  const volta = (n: number, el: preact.JSX.Element) => Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(360 / n) * i} 128 128)`}>{el}</g>);
  switch (estilo) {
    case 'liso': return <g>{anel(120, a, 10)}{anel(115, b, 3)}</g>;
    case 'duplo': return <g>{anel(122, a, 6)}{anel(113, b, 4)}</g>;
    case 'contas': return <g>{anel(119, b, 4)}{volta(36, <circle cx="128" cy="9" r="7" fill={a} stroke={b} stroke-width="1.5" />)}</g>;
    case 'tracos': return <g>{anel(120, b, 11)}{anel(120, a, 11, '18.85 18.85')}</g>;
    case 'dentes': return <g>{volta(30, <path d="M119 14L128 -2 137 14Z" fill={a} />)}{anel(117, b, 7)}</g>;
    case 'laurel': return <g>{anel(118, b, 4)}{volta(24, <path d="M128 1q14 8 4 20q-13-7-4-20z" fill={a} stroke={b} />)}</g>;
    case 'raios': return <g>{volta(32, <path d="M128 -4V14" stroke={a} stroke-width="5" stroke-linecap="round" />)}{anel(114, b, 6)}</g>;
    case 'blocos': return <g>{anel(119, b, 8)}{volta(16, <rect x="119" y="2" width="18" height="13" rx="2" fill={a} />)}</g>;
  }
}

/** Sombra, reflexo e contorno por cima da cor da coleção (o mesmo jeito de luz dos acessórios da loja). */
const SOMBRA = { fill: '#000', opacity: 0.24 } as const;
const LUZ = { fill: '#fff', opacity: 0.18 } as const;
const LINHA = { stroke: '#000', 'stroke-opacity': 0.4, 'stroke-width': 1.6, 'stroke-linejoin': 'round' } as const;

function forma(f: Forma, a: string, b: string) {
  switch (f) {
    case 'tricornio': return <g stroke-linejoin="round"><path d="M86 70Q86 20 127 20Q168 20 168 70Z" fill={a} {...LINHA} /><path d="M146 24Q168 30 168 70H150Q152 42 146 24Z" {...SOMBRA} /><path d="M58 76Q74 38 127 30Q180 38 196 76Q160 62 127 80Q94 62 58 76Z" fill={a} stroke={b} stroke-width="3" /><path d="M150 36Q180 42 194 72Q170 62 150 66Z" {...SOMBRA} /><path d="M64 72Q80 44 120 36Q88 48 72 70Z" {...LUZ} /></g>;
    case 'cartola': return <g><path d="M86 68L88 6Q127 0 166 6L168 68Z" fill={a} {...LINHA} /><path d="M152 3.5L166 6L168 68L153 70Z" {...SOMBRA} /><path d="M91 7L99 5.8L100 69L92 68Z" {...LUZ} /><path d="M87 52Q127 58 167 52V64Q127 70 87 64Z" fill={b} /><ellipse cx="127" cy="6" rx="39" ry="5.5" fill={a} {...LINHA} /><ellipse cx="127" cy="6" rx="39" ry="5.5" {...LUZ} /><ellipse cx="127" cy="70" rx="61" ry="8.5" fill={a} {...LINHA} /><path d="M70 69Q127 62 184 69Q127 66 70 71Z" {...LUZ} /></g>;
    case 'fedora': return <g><path d="M83 66Q81 16 127 24Q173 16 171 66Z" fill={a} {...LINHA} /><path d="M127 24Q120 36 127 46Q134 36 127 24Z" {...SOMBRA} /><path d="M148 20Q172 18 171 66H152Q154 38 148 20Z" {...SOMBRA} /><path d="M87 60Q86 30 108 22Q94 34 94 60Z" {...LUZ} /><path d="M83 54q44 8 88 0v11q-44 8-88 0z" fill={b} /><ellipse cx="127" cy="69" rx="67" ry="9.5" fill={a} {...LINHA} /><path d="M150 61Q186 64 194 69Q186 75 150 78Z" {...SOMBRA} /><path d="M66 68Q127 60 188 68Q127 64 66 70Z" {...LUZ} /></g>;
    case 'bone': return <g><path d="M81 78C80 14 174 14 173 78Z" fill={a} {...LINHA} /><path d="M141 31C160 33 173 50 173 78H152C153 56 150 42 141 31Z" {...SOMBRA} /><path d="M127 30V76M104 36Q99 54 99 77M150 36Q155 54 155 77" stroke="#000" stroke-opacity=".3" stroke-width="1.4" fill="none" /><path d="M92 62C92 44 102 34 117 30C105 38 98 48 97 64Z" {...LUZ} /><circle cx="127" cy="29" r="4" fill={a} {...LINHA} /><path d="M124 74q52-6 76 10q-36 7-76 2z" fill={b} {...LINHA} /><path d="M126 83q40 3 72 1q-36 7-72 2z" {...SOMBRA} /></g>;
    case 'boina': return <g transform="rotate(-6 127 60)"><ellipse cx="129" cy="45" rx="58" ry="24" fill={a} {...LINHA} /><path d="M152 25C174 31 188 41 186 51C182 63 160 67 144 67C156 57 158 41 152 25Z" {...SOMBRA} /><path d="M82 46C86 36 102 30 118 28C102 34 92 40 86 50Z" {...LUZ} /><path d="M83 62q44 12 88 0v10q-44 12-88 0z" fill={b} {...LINHA} /><path d="M128 22v-8" stroke={a} stroke-width="6" stroke-linecap="round" /></g>;
    case 'gorropelo': return <g><path d="M78 84Q72 18 127 20T176 84Q127 70 78 84Z" fill={a} {...LINHA} /><path d="M146 24Q178 30 176 84Q164 79 154 77Q158 46 146 24Z" {...SOMBRA} /><path d="M90 64Q90 36 112 26Q98 40 97 66Z" {...LUZ} /><path d="M78 82q49-18 98 0l-2 14q-47-14-94 0z" fill={b} {...LINHA} />{[86, 96, 106, 116, 127, 138, 148, 158, 168].map((x) => <path key={x} d={`M${x} ${80 - 8 * (1 - ((x - 127) / 49) ** 2)}l-2 10`} stroke="#000" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round" />)}</g>;
    case 'fone': return <g><path d="M82 104Q80 26 127 26T172 104" fill="none" stroke={a} stroke-width="9" /><rect x="67" y="92" width="20" height="36" rx="9" fill={b} /><rect x="167" y="92" width="20" height="36" rx="9" fill={b} /></g>;
    case 'peruca': return <g transform="translate(-1 6)" fill={a} stroke={b} stroke-width="2"><path d="M84 74Q82 30 128 30Q174 30 172 74Z" stroke="none" />{[[98, 48], [116, 38], [136, 37], [156, 44], [170, 60], [86, 60], [80, 80], [176, 82], [78, 102], [178, 104], [80, 124], [176, 126]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="13" />)}</g>;
    case 'oculos': return <g fill={b} fill-opacity=".45" stroke={a} stroke-width="5"><rect x="94" y="96" width="30" height="20" rx="6" /><rect x="134" y="96" width="30" height="20" rx="6" /><path d="M124 104h10" /></g>;
    case 'redondos': return <g fill={b} fill-opacity=".35" stroke={a} stroke-width="4"><circle cx="110" cy="106" r="15" /><circle cx="148" cy="106" r="15" /><path d="M125 104q4-4 8 0" /></g>;
    case 'monoculo': return <g><circle cx="148" cy="106" r="15" fill={b} fill-opacity=".4" stroke={a} stroke-width="5" /><path d="M160 116q14 24 2 54" fill="none" stroke={a} stroke-width="2" /></g>;
    case 'bigode': return <path d="M128 128c-8-6-24-6-30 8c10-4 20 4 30-2c10 6 20-2 30 2c-6-14-22-14-30-8z" fill={a} />;
    case 'visor': return <g><path d="M84 94q44-10 90 0v22q-45 10-90 0z" fill={a} /><path d="M84 94q44-10 90 0M84 116q45 10 90 0" fill="none" stroke={b} stroke-width="3" /></g>;
    case 'casaco': return <g><path d="M26 256C32 206 66 186 104 178L128 208 152 178C190 186 224 206 230 256Z" fill={a} /><path d="M104 178l24 30-14 8-22-30zM152 178l-24 30 14 8 22-30z" fill={b} />{[222, 236, 250].map((y) => <circle key={y} cx="128" cy={y} r="4" fill={b} />)}</g>;
    case 'colete': return <g><path d="M78 190l26-10 24 46 24-46 26 10 8 66H70z" fill={a} />{[232, 246].map((y) => <circle key={y} cx="128" cy={y} r="4" fill={b} />)}</g>;
    case 'gravata': return <g><path d="M118 176h20l-4 14 12 46-18 18-18-18 12-46z" fill={a} /><path d="M118 196l22 16M114 214l22 16" stroke={b} stroke-width="4" /></g>;
    case 'laco': return <g><path d="M128 184l-28-14v30zM128 184l28-14v30z" fill={a} /><rect x="121" y="177" width="14" height="15" rx="3" fill={b} /></g>;
    case 'lenco': return <g><path d="M98 172q30 18 60 0l-8 22-8-6-6 26-8-14-8 14-6-26-8 6z" fill={a} stroke={b} stroke-width="2" /></g>;
    case 'medalha': return <g><path d="M104 176l24 40 24-40" fill="none" stroke={b} stroke-width="8" /><circle cx="128" cy="228" r="18" fill={a} stroke={b} stroke-width="4" /></g>;
  }
}

/** Desenho do item histórico, ou null se o id não for de uma coleção. */
export function desenhoHist(id: string): preact.JSX.Element | null {
  for (const c of COLECOES) {
    const m = c.molduras.find((x) => `mold-${c.id}-${x[0]}` === id);
    if (m) return moldura(m[3], m[4], m[5]);
    const h = c.hans.find((x) => `${c.id}-${x[0]}` === id);
    if (h) return COM_ARTE.includes(id) ? <image href={`${base}hans-hist/${id}.webp`} width="256" height="256" /> : forma(h[4], h[5], h[6]);
  }
  return null;
}
export const PecaHist = ({ id }: { id: string }) => desenhoHist(id);

/** Forma (chapéu, óculos, gravata...) de um item histórico, ou null. */
export function formaHist(id: string): Forma | null {
  for (const c of COLECOES) {
    const h = c.hans.find((x) => `${c.id}-${x[0]}` === id);
    if (h) return h[4];
  }
  return null;
}
