import type { Equipados } from '../platform/acessorios';
import { PecaHist, formaHist } from './MascotHistoria';

/**
 * Acessórios do Clever Hans (desenhos originais em SVG, caixa 256x256, a mesma do HansSvg).
 * Estilo único (redesenho de 12/2026): cor base + sombra do lado direito/baixo + um reflexo no alto à esquerda
 * (a luz quente do palco) + contorno fino da mesma cor, mais escura. Tudo em formas chapadas com opacidade,
 * sem gradiente nem clipPath com id (as vitrines mostram dezenas de Hans na mesma página).
 * Medidas do Hans "cinema" nesta caixa (antes da escala .93 da cabeça), tiradas das seis poses: topo do cabelo y 34 (x 122),
 * cabelo de x 79 a 175 (y 66 nas pontas), linha do cabelo y 72. Os chapéus cobrem essa cúpula inteira com folga
 * (topo y <= 31) e a aba ou a faixa assenta na testa, em y ~64 nas laterais e ~76 no meio. olhos em (109,106) e (145,106), orelhas em x 83 e 167, gola em y ~186.
 * O palco é o círculo de centro (128,146) e raio 110: as molduras ficam em cima dessa borda.
 * Peças com classe `acc-*` se mexem um pouco ao comemorar ou falar (mascot.css; animações curtas e finitas).
 */

/* Paleta comum (base, sombra, luz, contorno). */
const C = {
  tinta: ['#2a2d35', '#1b1d23', '#4a4f5c', '#101115'],
  marinho: ['#273a63', '#1a2846', '#3d5488', '#121c33'],
  vinho: ['#8a2635', '#631a26', '#b04052', '#45101a'],
  floresta: ['#2f6650', '#214a3a', '#46876b', '#163126'],
  ouro: ['#d6a33e', '#a97a22', '#f3d27e', '#6e4d12'],
  prata: ['#c3c9d3', '#8f98a6', '#eef1f5', '#5b6370'],
  creme: ['#f1eadb', '#d3c7ad', '#ffffff', '#8a7d62'],
  roxo: ['#4c3790', '#352566', '#6a54b3', '#231845'],
  azul: ['#2f62ad', '#234a85', '#4a7fcc', '#163463'],
  petroleo: ['#22807a', '#185d58', '#38a39b', '#0f3e3b'],
  vermelho: ['#b8343b', '#8c242b', '#d9575d', '#5c161b'],
  castanho: ['#3e2618', '#2a190f', '#6a4630', '#1a0f08'],
} as const;
type Cor = keyof typeof C;
const base = (c: Cor) => C[c][0];
const sombra = (c: Cor) => C[c][1];
const luz = (c: Cor) => C[c][2];
const borda = (c: Cor) => C[c][3];
/** Forma com cor base e contorno fino. */
const F = ({ d, c, w = 1.6 }: { d: string; c: Cor; w?: number }) => <path d={d} fill={base(c)} stroke={borda(c)} stroke-width={w} stroke-linejoin="round" />;
/** Camada de sombra ou luz (sem contorno). */
const S = ({ d, c }: { d: string; c: Cor }) => <path d={d} fill={sombra(c)} />;
const L = ({ d, c, o = 1 }: { d: string; c: Cor; o?: number }) => <path d={d} fill={luz(c)} opacity={o} />;
/** Brilho branco suave (reflexo). */
const B = ({ d, o = 0.35 }: { d: string; o?: number }) => <path d={d} fill="#fff" opacity={o} />;
const estrela4 = (x: number, y: number, r: number) => `M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`;

/** Lâmina da gravata de tabuleiro: casas em duas colunas que acompanham a largura da lâmina. */
function laminaXadrez() {
  const y0 = 197, y1 = 237, ponta = 248, linhas = 6;
  const larg = (y: number) => 9 + ((y - y0) * 14) / (y1 - y0);
  const casas: preact.JSX.Element[] = [];
  for (let i = 0; i < linhas; i++) {
    const a = y0 + ((y1 - y0) * i) / linhas, b = y0 + ((y1 - y0) * (i + 1)) / linhas;
    const wa = larg(a) / 2, wb = larg(b) / 2;
    const r = (v: number) => Math.round(v * 10) / 10;
    casas.push(<path key={`e${i}`} d={`M${r(128 - wa)} ${r(a)}H128V${r(b)}H${r(128 - wb)}Z`} fill={i % 2 ? base('creme') : base('tinta')} />);
    casas.push(<path key={`d${i}`} d={`M128 ${r(a)}H${r(128 + wa)}L${r(128 + wb)} ${r(b)}H128Z`} fill={i % 2 ? base('tinta') : base('creme')} />);
  }
  casas.push(<path key="pe" d={`M116.5 ${y1}H128V${ponta}Z`} fill={base('creme')} />, <path key="pd" d={`M128 ${y1}H139.5L128 ${ponta}Z`} fill={base('tinta')} />);
  return casas;
}

/** Órbita da galáxia só fora do rosto (dois arcos que passam "por trás" do Hans). */
function orbita(): string {
  const pts: string[] = [];
  let caneta = false;
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2, rx = 120, ry = 40, ang = (-18 * Math.PI) / 180;
    const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    const x = 128 + ex * Math.cos(ang) - ey * Math.sin(ang), y = 150 + ex * Math.sin(ang) + ey * Math.cos(ang);
    const fora = Math.abs(x - 128) > 58 || y > 232;
    if (fora) { pts.push(`${caneta ? 'L' : 'M'}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`); caneta = true; } else caneta = false;
  }
  return pts.join('');
}

/** Ponto do galho dos louros (círculo em volta da cabeça), pelo ângulo em graus. */
const folhaLouro = (g: number) => ({ x: Math.round((127 + 50 * Math.cos((g * Math.PI) / 180)) * 10) / 10, y: Math.round((80 + 46 * Math.sin((g * Math.PI) / 180)) * 10) / 10 });

/** Moldura sobre a borda do palco (centro 128,146; raio 110). */
const PC = { cx: 128, cy: 146 };
const anel = (r: number, cor: string, w: number, extra: Record<string, string | number> = {}) => <circle cx={PC.cx} cy={PC.cy} r={r} fill="none" stroke={cor} stroke-width={w} {...extra} />;
const aoRedor = (n: number, f: (i: number) => preact.JSX.Element, desvio = 0) => Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${desvio + (360 / n) * i} ${PC.cx} ${PC.cy})`}>{f(i)}</g>);

export function Peca({ id }: { id: string }) {
  switch (id) {
    /* ---------- cabeça ---------- */
    case 'fita':
      return (
        <g>
          <F c="vermelho" d="M78 64Q127 76 176 64L176 77Q127 89 78 77Z" />
          <S c="vermelho" d="M150 70Q164 68 176 64L176 77Q164 80 150 83Z" />
          <path d="M79 70.5Q127 82.5 175.5 70.5" stroke="#fff" stroke-width="2" fill="none" opacity=".85" />
          <B d="M84 67Q104 72 124 73.5L124 76Q104 75 84 70Z" o={0.3} />
          <g class="acc-balanca" style={{ transformOrigin: '176px 70px' }}>
            <g transform="translate(2 -6)">
              <F c="vermelho" d="M172 72Q186 74 198 66Q194 80 180 84Z" w={1.4} />
              <F c="vermelho" d="M172 80Q186 86 192 102Q182 96 172 90Z" w={1.4} />
              <S c="vermelho" d="M176 84Q186 90 192 102Q182 96 174 90Z" />
              <circle cx="174" cy="76" r="5" fill={base('vermelho')} stroke={borda('vermelho')} stroke-width="1.4" />
            </g>
          </g>
        </g>
      );
    case 'cartola':
      return (
        <g>
          <F c="tinta" d="M66 70C66 61.5 188 61.5 188 70C188 78.5 66 78.5 66 70Z" />
          <F c="tinta" d="M86 68L89 6Q127 -1 165 6L168 68Q127 73 86 68Z" />
          <S c="tinta" d="M151 3.5Q159 4.6 165 6L168 69Q160 71 152 72Z" />
          <L c="tinta" d="M91 8Q94 7 98 6.5L99 71Q95 70.6 92 70Z" o={0.9} />
          <path d="M86.8 53Q127 59 167.2 53L167.6 66Q127 72 86.6 66Z" fill={base('vinho')} stroke={borda('vinho')} stroke-width="1.2" />
          <path d="M87 55Q127 61 167.3 55" stroke={luz('vinho')} stroke-width="1.4" fill="none" />
          <ellipse cx="127" cy="6" rx="38" ry="6" fill={luz('tinta')} stroke={borda('tinta')} stroke-width="1.6" />
          <B d="M73 68Q127 62 181 68Q127 65 73 70Z" o={0.18} />
        </g>
      );
    case 'capelo':
      return (
        <g>
          <F c="marinho" d="M80 77C79 44 175 44 174 77Q127 88 80 77Z" />
          <S c="marinho" d="M150 50Q172 58 174 77Q163 81 150 83Z" />
          <path d="M57 44L127 67L197 44V49L127 72L57 49Z" fill={sombra('marinho')} stroke={borda('marinho')} stroke-width="1.4" stroke-linejoin="round" />
          <F c="marinho" d="M57 44L127 21L197 44L127 67Z" />
          <L c="marinho" d="M57 44L127 21L127 30L76 45Z" o={0.9} />
          <circle cx="127" cy="44" r="3.6" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1" />
          <g class="acc-balanca" style={{ transformOrigin: '127px 44px' }}>
            <path d="M127 44L178 56V82" stroke={base('ouro')} stroke-width="2.4" fill="none" stroke-linejoin="round" />
            <F c="ouro" d="M174 80H182L184 98Q178 101 172 98Z" w={1.2} />
            <S c="ouro" d="M179 81H182L184 98Q181 99.5 179 99.6Z" />
          </g>
        </g>
      );
    case 'coroa':
      return (
        <g>
          <F c="ouro" d="M86 66L79 26L104 45L127 14L150 45L175 26L168 66Q127 76 86 66Z" />
          <S c="ouro" d="M127 14L150 45L175 26L168 66Q150 71 127 72Z" />
          <L c="ouro" d="M79 26L104 45L96 66L86 66Z" o={0.85} />
          <F c="ouro" d="M82.5 60Q127 70 171.5 60L171.8 73Q127 83 82.2 73Z" w={1.4} />
          <path d="M83 62.5Q127 72.5 171.6 62.5" stroke={luz('ouro')} stroke-width="1.4" fill="none" />
          <ellipse cx="127" cy="71" rx="5" ry="4.4" fill="#b3283f" stroke="#5c1020" stroke-width="1.2" />
          <ellipse cx="104" cy="69" rx="3.6" ry="3.2" fill="#2d5fa8" stroke="#16305c" stroke-width="1.1" />
          <ellipse cx="150" cy="69" rx="3.6" ry="3.2" fill="#2d5fa8" stroke="#16305c" stroke-width="1.1" />
          <g class="acc-brilho">
            {[[79, 26], [127, 14], [175, 26]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={base('creme')} stroke={borda('creme')} stroke-width="1.1" />)}
            <circle cx="125.6" cy="69.6" r="1.3" fill="#fff" opacity=".8" />
          </g>
        </g>
      );
    case 'boina':
      return (
        <g transform="rotate(-6 127 60)">
          <F c="marinho" d="M72 56C68 36 100 22 132 22C168 22 190 36 186 52C182 64 156 68 128 68C100 68 76 66 72 56Z" />
          <S c="marinho" d="M152 26C174 32 188 42 186 52C182 64 160 68 144 68C156 58 158 42 152 26Z" />
          <B d="M82 48C86 38 102 32 118 30C102 36 92 42 86 52Z" o={0.22} />
          <F c="tinta" d="M83 62Q127 74 171 62L172 72Q127 84 82 72Z" w={1.4} />
          <path d="M128 22.5V16.5" stroke={borda('marinho')} stroke-width="4" stroke-linecap="round" />
          <g transform="translate(156 50)">
            <circle r="5.6" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1.1" />
            <path d="M0 -3.4a1.5 1.5 0 1 1 0 .01M-1.3 -1.2h2.6l.6 2.6h1.1v1.4h-6v-1.4h1.1Z" fill={borda('ouro')} />
          </g>
        </g>
      );
    case 'mago':
      return (
        <g>
          <F c="roxo" d="M62 70C62 61 192 61 192 70C192 79.5 62 79.5 62 70Z" />
          <F c="roxo" d="M82 68Q99 34 128 8Q137 -1 148 1Q144 9 144 22Q148 46 172 68Q127 77 82 68Z" />
          <S c="roxo" d="M138 5Q144 1 148 1Q144 9 144 22Q148 46 172 68Q161 71 150 72Q138 42 138 5Z" />
          <L c="roxo" d="M89 67Q104 38 126 14Q112 40 104 69Z" o={0.8} />
          <F c="ouro" d="M84.5 61Q127 69.5 169.5 61L172 67.6Q127 76.5 82 67.6Z" w={1.2} />
          <g class="acc-brilho">
            <path d={estrela4(130, 32, 6)} fill={base('ouro')} />
            <path d={estrela4(114, 50, 4)} fill={base('creme')} />
            <circle cx="144" cy="48" r="1.8" fill={base('creme')} />
          </g>
        </g>
      );
    case 'gorro':
      return (
        <g>
          <F c="floresta" d="M79 70C78 14 176 14 175 70Z" />
          <S c="floresta" d="M141 30C160 32 175 47 175 70H152C153 53 150 40 141 30Z" />
          {[94, 106, 118, 130, 142, 154, 164].map((x) => <path key={x} d={`M${x} 68Q${x + (x - 127) * 0.12} 46 ${127 + (x - 127) * 0.55} 26`} stroke={sombra('floresta')} stroke-width="1.4" fill="none" opacity=".7" />)}
          <B d="M90 58C90 40 102 30 116 27C104 34 96 44 95 58Z" o={0.18} />
          <F c="floresta" d="M77 63Q127 75 177 63V79Q127 91 77 79Z" />
          <S c="floresta" d="M152 70Q166 67 177 63V79Q166 82 152 85Z" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => { const x = 82 + i * 9; const t = (x - 127) / 50; return <path key={i} d={`M${x} ${Math.round((69 - 6 * t * t) * 10) / 10}v11`} stroke={sombra('floresta')} stroke-width="1.6" opacity=".8" />; })}
          <g class="acc-balanca" style={{ transformOrigin: '127px 28px' }}>
            <circle cx="127" cy="20" r="10.5" fill={base('creme')} stroke={borda('creme')} stroke-width="1.4" />
            <path d="M132 12a10.5 10.5 0 0 1 2 16a10 10 0 0 1-12 1a12 12 0 0 0 10-17Z" fill={sombra('creme')} />
            <circle cx="123" cy="16.5" r="3" fill="#fff" opacity=".8" />
          </g>
        </g>
      );
    case 'fone':
      return (
        <g>
          <path d="M82 104C69 4 185 4 172 104" stroke={borda('tinta')} stroke-width="10.5" fill="none" stroke-linecap="round" />
          <path d="M82 104C69 4 185 4 172 104" stroke={base('tinta')} stroke-width="7.5" fill="none" stroke-linecap="round" />
          <path d="M88 60C96 38 112 30 127 29.5" stroke={luz('tinta')} stroke-width="2" fill="none" stroke-linecap="round" />
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(254 0) scale(-1 1)' : undefined}>
              <F c="tinta" d="M70 98Q70 92 77 92H85Q90 92 90 98V126Q90 132 85 132H77Q70 132 70 126Z" />
              <path d="M85 94Q89 95 89 99V125Q89 130 85 130Z" fill={sombra('tinta')} />
              <path d="M73.5 100v22" stroke={luz('tinta')} stroke-width="2" stroke-linecap="round" />
              <circle class="acc-brilho" cx="77" cy="125" r="1.8" fill={base('petroleo')} />
              <path d="M74 96Q80 92 86 96" stroke={base('petroleo')} stroke-width="1.6" fill="none" />
            </g>
          ))}
        </g>
      );
    case 'laco':
      return (
        <g>
          <F c="vermelho" d="M80 84C79 13 175 13 174 84Q127 70 80 84Z" />
          <S c="vermelho" d="M141 32C160 34 174 54 174 84Q162 79 152 77C153 58 150 44 141 32Z" />
          <B d="M90 64C90 44 102 32 118 28C106 36 98 48 96 66Z" o={0.2} />
          {[[98, 52], [114, 40], [133, 38], [150, 46], [106, 66], [125, 56], [143, 62], [160, 60]].map(([x, y]) => <g key={`${x}-${y}`} fill={base('creme')} opacity=".9"><circle cx={x} cy={y} r="2.2" /><circle cx={x + 3.5} cy={y + 3} r=".9" /></g>)}
          <path d="M81 82Q127 68 173 82" stroke={sombra('vermelho')} stroke-width="2" fill="none" />
          <g class="acc-balanca" style={{ transformOrigin: '173px 78px' }}>
            <g transform="translate(1 -2)">
              <F c="vermelho" d="M170 76Q186 70 194 74Q186 84 172 84Z" w={1.4} />
              <F c="vermelho" d="M170 82Q184 92 188 106Q178 100 170 90Z" w={1.4} />
              <S c="vermelho" d="M174 88Q184 94 188 106Q178 100 172 92Z" />
              <ellipse cx="172" cy="80" rx="5" ry="5.5" fill={base('vermelho')} stroke={borda('vermelho')} stroke-width="1.4" />
            </g>
          </g>
        </g>
      );
    /* ---------- rosto ---------- */
    case 'oculos-sol':
      return (
        <g>
          <path d="M84 100L95 101M161 101L172 100" stroke={borda('tinta')} stroke-width="3" stroke-linecap="round" />
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(256 0) scale(-1 1)' : undefined}>
              <path d="M94.5 98.5H123Q125.5 98.5 125 101.5L122.6 112Q121.5 116.5 116.5 116.5H102Q97.5 116.5 96.4 112.6L93 101.5Q92.6 98.5 94.5 98.5Z" fill="#1b2130" stroke={borda('tinta')} stroke-width="2.4" stroke-linejoin="round" />
              <path d="M98 101.5H107L101 114Q98.6 113.6 97.8 111Z" fill="#fff" opacity=".14" />
            </g>
          ))}
          <path d="M123.5 101.5Q128 98.5 132.5 101.5" stroke={borda('tinta')} stroke-width="2.6" fill="none" />
          <path class="acc-brilho" d="M110 102.5l6 -1.2M146 102.5l6 -1.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55" />
        </g>
      );
    case 'monoculo':
      return (
        <g>
          <circle cx="145" cy="106" r="12.5" fill="#d9ecff" fill-opacity=".16" stroke={borda('ouro')} stroke-width="4.2" />
          <circle cx="145" cy="106" r="12.5" fill="none" stroke={base('ouro')} stroke-width="2.4" />
          <path d="M136.5 98a12.5 12.5 0 0 1 9 -4.4" stroke={luz('ouro')} stroke-width="1.4" fill="none" stroke-linecap="round" />
          <path class="acc-brilho" d="M139.5 101.5l4.6 -2" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8" />
          <g class="acc-balanca" style={{ transformOrigin: '156px 113px' }}>
            <path d="M156 113q11 22 2 44q-4 12 5 26" stroke={base('ouro')} stroke-width="1.5" fill="none" stroke-linecap="round" stroke-dasharray="2.2 1.6" />
          </g>
        </g>
      );
    case 'redondos':
      return (
        <g fill="none">
          <circle cx="109" cy="106" r="13" fill="#e6f2ff" fill-opacity=".12" stroke="#5a3d1c" stroke-width="3" />
          <circle cx="147" cy="106" r="13" fill="#e6f2ff" fill-opacity=".12" stroke="#5a3d1c" stroke-width="3" />
          <path d="M99 99a13 13 0 0 1 8 -5.6M137 99a13 13 0 0 1 8 -5.6" stroke="#b08550" stroke-width="1.3" stroke-linecap="round" />
          <path d="M122 104q6 -5 12 0M96 103L84 99.5M160 103L172 99.5" stroke="#5a3d1c" stroke-width="2.6" stroke-linecap="round" />
          <path d="M102 103l5 -2.5M140 103l5 -2.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".45" />
        </g>
      );
    case 'bigode':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 130px' }}>
          <path d="M128 126c-6-6-15-6-21-1c-5 4-11 4-15-1c-2 9 6 16 15 15c7-1 14-5 21-7c7 2 14 6 21 7c9 1 17-6 15-15c-4 5-10 5-15 1c-6-5-15-5-21 1Z" fill={base('castanho')} stroke={borda('castanho')} stroke-width="1.3" stroke-linejoin="round" />
          <path d="M126 129c-6-3-12-3-17 0c-5 3-10 3-13 1c5 5 12 5 18 2c4-2 8-3 12-3Z" fill={luz('castanho')} opacity=".7" />
        </g>
      );
    case 'viseira':
      return (
        <g>
          <path d="M86 98Q128 88 170 98L167 112Q160 119 148 117L136 114Q128 111 120 114L108 117Q96 119 89 112Z" fill="#3ad6e8" fill-opacity=".42" stroke={borda('tinta')} stroke-width="2" stroke-linejoin="round" />
          <path d="M86 98Q128 88 170 98" stroke={base('tinta')} stroke-width="5" fill="none" stroke-linecap="round" />
          <path d="M92 104Q110 99 126 100" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7" />
          <circle class="acc-brilho" cx="164" cy="105" r="1.8" fill="#bdf6ff" />
        </g>
      );
    /* ---------- pescoço ---------- */
    case 'cachecol':
      return (
        <g>
          <g class="acc-balanca" style={{ transformOrigin: '144px 190px' }}>
            <F c="vinho" d="M138 186L156 188L160 236L142 238Z" />
            <S c="vinho" d="M150 187.5L156 188L160 236L154 236.6Z" />
            <path d="M140.5 220L158.6 218.4M141 226L159 224.4" stroke={base('creme')} stroke-width="2.6" />
            {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${143 + i * 3.8} ${237.6 - i * 0.4}v6`} stroke={base('vinho')} stroke-width="2" stroke-linecap="round" />)}
          </g>
          <F c="vinho" d="M96 172Q128 190 160 172L162 186Q128 208 94 186Z" />
          <S c="vinho" d="M144 182Q154 178 160 172L162 186Q154 192 146 196Z" />
          {[104, 116, 128, 140, 152].map((x) => <path key={x} d={`M${x} ${178 + (x === 128 ? 6 : Math.abs(x - 128) < 20 ? 4 : 0)}v10`} stroke={sombra('vinho')} stroke-width="1.4" opacity=".7" />)}
          <B d="M100 176Q114 184 126 186Q112 186 100 180Z" o={0.25} />
        </g>
      );
    case 'borboleta':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 190px' }}>
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(256 0) scale(-1 1)' : undefined}>
              <F c="marinho" d="M128 190L109 178Q102 176 102 183V197Q102 204 109 202Z" />
              <path d="M109 180Q105 179.4 105 184V189L118 186Z" fill={luz('marinho')} opacity=".9" />
              <path d="M128 190L112 196Q106 198 104.5 196.5Q106 202 110 201.4Z" fill={sombra('marinho')} />
            </g>
          ))}
          <F c="marinho" d="M122 184Q128 182 134 184V196Q128 198 122 196Z" />
          <path d="M123.5 186h4" stroke={luz('marinho')} stroke-width="1.6" stroke-linecap="round" />
        </g>
      );
    case 'gravata-xadrez':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 184px' }}>
          {laminaXadrez()}
          <path d="M123.5 197H132.5L139.5 237L128 248L116.5 237Z" fill="none" stroke={borda('tinta')} stroke-width="1.6" stroke-linejoin="round" />
          <F c="tinta" d="M120.5 185H135.5L132.5 197H123.5Z" w={1.4} />
          <path d="M122.5 187h5" stroke={luz('tinta')} stroke-width="1.6" stroke-linecap="round" />
        </g>
      );
    case 'faixa':
      return (
        <g>
          <F c="vinho" d="M58 186L76 182L206 246L196 262Z" />
          <path d="M62 188.6L201 255" stroke={base('ouro')} stroke-width="2" />
          <path d="M70 182.6L205 248.5" stroke={base('ouro')} stroke-width="2" />
          <B d="M60 186L74 183L120 205L112 210Z" o={0.16} />
          <g class="acc-brilho" transform="translate(132 222)">
            {aoRedorLocal(10, 11)}
            <circle r="8" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1.3" />
            <path d={estrela4(0, 0, 5)} fill={luz('ouro')} />
          </g>
        </g>
      );
    case 'medalha':
      return (
        <g>
          <path d="M106 180L122 214H130L114 180Z" fill={base('marinho')} stroke={borda('marinho')} stroke-width="1.2" stroke-linejoin="round" />
          <path d="M150 180L134 214H126L142 180Z" fill={base('marinho')} stroke={borda('marinho')} stroke-width="1.2" stroke-linejoin="round" />
          <path d="M110 180L124 210M146 180L132 210" stroke={base('vermelho')} stroke-width="2.4" />
          <g class="acc-balanca" style={{ transformOrigin: '128px 212px' }}>
            <circle cx="128" cy="228" r="15" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1.6" />
            <path d="M139 219a15 15 0 0 1 -6 22.4a15 15 0 0 1 -17 -4.4a15 15 0 0 0 23 -18Z" fill={sombra('ouro')} />
            <circle cx="128" cy="228" r="10.5" fill="none" stroke={luz('ouro')} stroke-width="1.2" />
            <path d="M128 220.5a2.6 2.6 0 1 1 0 .01M125.6 224.6h4.8l1.2 5h2v2.6h-11.2v-2.6h2Z" fill={sombra('ouro')} />
            <circle cx="122" cy="221.5" r="2.2" fill="#fff" opacity=".55" />
          </g>
        </g>
      );
    case 'capa':
      return (
        <g>
          <g class="acc-onda" style={{ transformOrigin: '128px 186px' }}>
            <F c="vinho" d="M28 256C32 214 62 192 102 182L110 192C90 212 84 236 86 256Z" />
            <F c="vinho" d="M228 256C224 214 194 192 154 182L146 192C166 212 172 236 170 256Z" />
            <path d="M86 256C84 236 90 212 110 192L104 188C82 208 76 234 76 256Z" fill={sombra('vinho')} />
            <path d="M170 256C172 236 166 212 146 192L152 188C174 208 180 234 180 256Z" fill={sombra('vinho')} />
            <B d="M34 250C40 216 64 198 96 188C70 200 50 222 44 252Z" o={0.18} />
          </g>
          <path d="M106 190Q128 199 150 190" stroke={base('ouro')} stroke-width="1.6" fill="none" stroke-dasharray="2.4 1.6" />
          {[106, 150].map((x) => <g key={x}><circle cx={x} cy="190" r="5" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1.3" /><circle cx={x - 1.4} cy="188.6" r="1.4" fill="#fff" opacity=".6" /></g>)}
        </g>
      );
    /* ---------- baús: acessórios ---------- */
    case 'bone':
      return (
        <g>
          <F c="azul" d="M81 77C80 14 174 14 173 77Z" />
          <S c="azul" d="M141 31C160 33 173 50 173 77H150C152 56 150 42 141 31Z" />
          <path d="M127 30V75M104 36Q99 54 99 76M150 36Q155 54 155 76" stroke={sombra('azul')} stroke-width="1.4" fill="none" />
          <B d="M92 62C92 44 102 34 117 30C105 38 98 48 97 64Z" o={0.22} />
          <F c="azul" d="M79 72Q127 60 175 72L180 81Q127 98 74 81Z" />
          <path d="M81 76.5Q127 90 173 76.5L180 81Q127 98 74 81Z" fill={sombra('azul')} />
          <circle cx="127" cy="29" r="4" fill={sombra('azul')} stroke={borda('azul')} stroke-width="1.2" />
        </g>
      );
    case 'louros':
      return (
        <g class="acc-brilho">
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(254 0) scale(-1 1)' : undefined}>
              <path d={`M${folhaLouro(166).x} ${folhaLouro(166).y}A50 46 0 0 1 ${folhaLouro(262).x} ${folhaLouro(262).y}`} stroke={sombra('ouro')} stroke-width="2.2" fill="none" stroke-linecap="round" />
              {[168, 180, 192, 204, 216, 228, 240, 252].map((g, i) => {
                const p = folhaLouro(g);
                return [-1, 1].map((f) => (
                  <path key={`${g}${f}`} transform={`translate(${p.x} ${p.y}) rotate(${g + 180 + f * 34})`} d="M0 0Q-4.6 -7 0 -14Q4.6 -7 0 0Z" fill={(i + (f > 0 ? 1 : 0)) % 2 ? base('ouro') : luz('ouro')} stroke={borda('ouro')} stroke-width="1" stroke-linejoin="round" />
                ));
              })}
            </g>
          ))}
        </g>
      );
    case 'lenco':
      return (
        <g>
          <F c="petroleo" d="M96 172Q128 192 160 172L156 186L128 228L100 186Z" />
          <S c="petroleo" d="M146 180Q154 177 160 172L156 186L128 228L134 194Z" />
          <path d="M98 176Q128 194 158 176" stroke={luz('petroleo')} stroke-width="2" fill="none" />
          {[[116, 190], [128, 200], [140, 190], [122, 210], [134, 210], [128, 186]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill={base('creme')} opacity=".85" />)}
        </g>
      );
    case 'manto':
      return (
        <g>
          <F c="roxo" d="M26 256C32 206 66 186 104 178L128 200L152 178C190 186 224 206 230 256H190C186 222 170 204 152 198L128 216L104 198C86 204 70 222 66 256Z" />
          <path d="M152 198C170 204 186 222 190 256H230C226 228 214 210 196 198C182 194 166 194 152 198Z" fill={sombra('roxo')} />
          <path d="M26 256C32 206 66 186 104 178M230 256C224 206 190 186 152 178" fill="none" stroke={base('ouro')} stroke-width="3.4" />
          <F c="creme" d="M94 180Q128 214 162 180L168 188Q128 232 88 188Z" w={1.3} />
          {[[106, 196], [128, 207], [150, 196], [117, 203], [139, 203]].map(([x, y]) => <path key={x} d={`M${x} ${y - 2.6}l1.6 2.6l-1.6 2.6l-1.6 -2.6Z`} fill={borda('tinta')} />)}
          <B d="M34 248C40 214 64 196 98 186C72 198 52 220 44 250Z" o={0.16} />
        </g>
      );
    /* ---------- baús: molduras (aro em cima da borda do palco) ---------- */
    case 'mold-madeira':
      return (
        <g>
          {anel(110, '#4a2a12', 11)}
          {anel(110, '#80502a', 8)}
          {anel(110, '#a86d3c', 8, { 'stroke-dasharray': '30 9 14 11 40 7', opacity: '.55' })}
          {anel(105.6, '#d39c62', 1.2)}
          {anel(114.4, '#2e1808', 1.2)}
          <path d="M44 92A110 110 0 0 1 100 40" stroke="#fff" stroke-width="2" fill="none" opacity=".22" stroke-linecap="round" />
        </g>
      );
    case 'mold-xadrez':
      return (
        <g>
          {anel(110, '#16171b', 10)}
          {anel(110, '#efe8da', 8, { 'stroke-dasharray': `${(Math.PI * 220) / 32} ${(Math.PI * 220) / 32}` })}
          {anel(105.4, '#16171b', 1.4)}
          {anel(114.6, '#16171b', 1.4)}
        </g>
      );
    case 'mold-prata':
      return (
        <g>
          {anel(110, '#5b6370', 11)}
          {anel(110, '#b9c0cb', 8)}
          {anel(106, '#eef1f5', 1.4)}
          {anel(114, '#7c8593', 1.2)}
          {aoRedor(12, () => <path d={`M128 ${146 - 113}v5`} stroke="#5b6370" stroke-width="2" stroke-linecap="round" />)}
          <path d="M42 100A110 110 0 0 1 92 42" stroke="#fff" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round" />
        </g>
      );
    case 'mold-chamas':
      return (
        <g>
          {aoRedor(18, (i) => <path d={`M120 ${146 - 108}Q${i % 2 ? 122 : 134} ${146 - 124} 128 ${146 - 134}Q${i % 2 ? 140 : 138} ${146 - 122} 136 ${146 - 108}Z`} fill={i % 2 ? '#f08a24' : '#e2552a'} stroke="#8a2410" stroke-width="1.2" stroke-linejoin="round" />)}
          {aoRedor(18, (i) => <path d={`M124 ${146 - 108}Q${i % 2 ? 126 : 130} ${146 - 118} 128 ${146 - 124}Q${i % 2 ? 133 : 132} ${146 - 116} 132 ${146 - 108}Z`} fill="#ffcf5a" />, 0)}
          {anel(110, '#8a2410', 9)}
          {anel(110, '#c43a1c', 6)}
          {anel(108, '#ff9a4a', 1.2)}
        </g>
      );
    case 'mold-real':
      return (
        <g>
          {anel(110, '#6e4d12', 12)}
          {anel(110, '#d6a33e', 9)}
          {anel(104.6, '#3a2470', 2)}
          {anel(107.4, '#f3d27e', 1.2)}
          {aoRedor(8, (i) => <circle cx="128" cy={146 - 110} r="4.2" fill={i % 2 ? '#2d5fa8' : '#b3283f'} stroke="#3a250a" stroke-width="1.1" />, 22.5)}
          <g transform="translate(128 34)">
            <F c="ouro" d="M-20 4L-23 -18L-10 -8L0 -24L10 -8L23 -18L20 4Z" w={1.4} />
            <S c="ouro" d="M0 -24L10 -8L23 -18L20 4H0Z" />
            {[[-23, -18], [0, -24], [23, -18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.8" fill={base('creme')} stroke={borda('creme')} stroke-width=".9" />)}
          </g>
        </g>
      );
    /* ---------- baús: efeitos ---------- */
    case 'fx-estrelas':
      return (
        <g class="acc-brilho">
          {[[38, 58, 11], [220, 50, 13], [232, 150, 8], [24, 162, 9], [64, 22, 6], [196, 96, 6], [44, 112, 4], [214, 206, 5]].map(([x, y, r]) => (
            <g key={`${x}-${y}`}><path d={estrela4(x, y, r)} fill="#f6cf5c" stroke="#a87a1c" stroke-width="1" stroke-linejoin="round" /><path d={estrela4(x, y, r * 0.45)} fill="#fff7da" /></g>
          ))}
        </g>
      );
    case 'fx-folhas':
      return (
        <g class="acc-balanca" style={{ transformOrigin: '128px 128px' }}>
          {[[30, 60, 30, '#c9672e'], [226, 78, -40, '#4f9a5e'], [34, 182, 110, '#d99a3a'], [220, 190, 200, '#b84a2c'], [194, 30, 70, '#d99a3a'], [60, 236, 150, '#4f9a5e']].map(([x, y, a, c]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
              <path d="M0 -15C10 -9 10 8 0 15C-10 8 -10 -9 0 -15Z" fill={c as string} stroke="#3a2412" stroke-width="1.1" stroke-opacity=".6" />
              <path d="M0 -12V13" stroke="#fff" stroke-width="1" opacity=".45" />
            </g>
          ))}
        </g>
      );
    case 'fx-raios':
      return (
        <g class="acc-brilho">
          {[[36, 68, 1], [220, 58, -1], [30, 178, -1], [226, 170, 1]].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s} 1)`}>
              <path d="M5 -20L-9 3H0L-5 20L11 -5H2L7 -20Z" fill="#ffd64a" stroke="#9a6a00" stroke-width="1.4" stroke-linejoin="round" />
              <path d="M5 -17L-5 1H-1L4 -11Z" fill="#fff6c7" opacity=".8" />
            </g>
          ))}
        </g>
      );
    case 'fx-galaxia':
      return (
        <g class="acc-brilho">
          <path d={orbita()} fill="none" stroke="#9b7cff" stroke-width="2" stroke-linecap="round" opacity=".8" />
          {[[22, 172, 7, '#5fd3ff'], [236, 110, 8, '#ff6fb1'], [62, 34, 2.4, '#fff'], [206, 226, 2.4, '#fff'], [216, 30, 1.8, '#fff'], [34, 96, 1.8, '#fff']].map(([x, y, r, c]) => (
            <g key={`${x}-${y}`}>
              {(r as number) > 4 && <circle cx={x} cy={y} r={(r as number) + 5} fill={c as string} opacity=".18" />}
              <circle cx={x} cy={y} r={r} fill={c as string} />
              {(r as number) > 4 && <circle cx={(x as number) - 2} cy={(y as number) - 2.4} r="2" fill="#fff" opacity=".6" />}
            </g>
          ))}
        </g>
      );
    default:
      return <PecaHist id={id} />;
  }
}

/** Molduras já desenhadas na borda do palco; as históricas (caixa antiga, centro 128,128 e raio 120) são encaixadas nela. */
const MOLDURAS_NOVAS = ['mold-madeira', 'mold-xadrez', 'mold-prata', 'mold-chamas', 'mold-real'];

/** Pétalas da roseta da faixa, em volta da origem. */
function aoRedorLocal(n: number, r: number) {
  return Array.from({ length: n }, (_, i) => <path key={i} transform={`rotate(${(360 / n) * i})`} d={`M-3 0L0 ${-r}L3 0Z`} fill={sombra('vinho')} />);
}

/**
 * Onde cada chapéu assenta na testa: [y nas laterais (x 78 e 176), y no meio (x 127), giro em graus em volta de (127,60)].
 * Com o chapéu, a arte do Hans só aparece abaixo dessa linha: o cabelo que ficaria por fora some e o chapéu
 * envolve a cabeça. A linha passa por dentro da faixa ou da aba, então nunca abre um vão entre o chapéu e a testa.
 * Fita, fone e louros não cortam nada (o cabelo aparece por cima deles de propósito).
 */
const CORTE: Record<string, readonly [number, number, number?]> = {
  cartola: [69, 71], capelo: [72, 80], coroa: [66, 74], boina: [66, 76, -6], mago: [68, 71], gorro: [71, 78], laco: [80, 76], bone: [74, 80],
};
const CORTE_HIST: Partial<Record<string, readonly [number, number, number?]>> = {
  tricornio: [66, 70], cartola: [69, 70], fedora: [68, 69], bone: [74, 76], boina: [66, 76, -6], gorropelo: [86, 80], peruca: [72, 74],
};

/** Borda de baixo de cada chapéu na testa (mesmo formato do CORTE): ali entra uma sombra suave, como a de um chapéu de verdade. */
const ABA: Record<string, readonly [number, number, number?]> = {
  cartola: [75, 78.5], capelo: [77, 82.5], coroa: [73, 79], boina: [72, 78, -6], mago: [74, 79.5], gorro: [79, 85], laco: [84, 77], bone: [81, 89],
};
const ABA_HIST: Partial<Record<string, readonly [number, number, number?]>> = {
  tricornio: [72, 80], cartola: [76, 78.5], fedora: [75, 78.5], bone: [78, 78], boina: [72, 78, -6], gorropelo: [92, 86], peruca: [80, 80],
};
const abaDe = (id: string) => ABA[id] ?? ABA_HIST[formaHist(id) ?? ''];

/** Sombra do chapéu na testa: três faixas finas e transparentes, a mais escura colada na aba. */
function SombraAba({ id }: { id: string }) {
  const a = abaDe(id);
  if (!a) return null;
  const [lado, meio, giro = 0] = a;
  const faixa = (h: number) => `M80 ${lado - 1}Q127 ${2 * meio - lado - 1} 174 ${lado - 1}V${lado + h}Q127 ${2 * meio - lado + h} 80 ${lado + h}Z`;
  return (
    <g transform={giro ? `rotate(${giro} 127 60)` : undefined} fill="#2a1408">
      <path d={faixa(7)} opacity=".1" />
      <path d={faixa(4)} opacity=".12" />
      <path d={faixa(2)} opacity=".14" />
    </g>
  );
}

/** Máscara (imagem SVG em data URL, no quadro das poses) que esconde o cabelo por fora do chapéu; undefined sem chapéu. */
export function corteDoChapeu(id: string | undefined): string | undefined {
  if (!id) return undefined;
  const c = CORTE[id] ?? CORTE_HIST[formaHist(id) ?? ''];
  if (!c) return undefined;
  const [lado, meio, giro = 0] = c;
  const d = `M-120 ${lado}H78Q127 ${2 * meio - lado} 176 ${lado}H380V420H-120Z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="19.2 38.4 217.6 217.6"><path transform="translate(129 107) scale(.93) translate(-128 -106) rotate(${giro} 127 60)" d="${d}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function Acessorios({ equipados }: { equipados: Equipados }) {
  return (
    <>
    <svg class="mascot__acc" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      {equipados.efeito && <Peca id={equipados.efeito} />}
      {equipados.moldura && (MOLDURAS_NOVAS.includes(equipados.moldura) ? <Peca id={equipados.moldura} /> : <g transform="translate(128 146) scale(.9167) translate(-128 -128)"><Peca id={equipados.moldura} /></g>)}
      {equipados.pescoco && <g transform="translate(129 178) scale(.93) translate(-128 -182)"><Peca id={equipados.pescoco} /></g>}
      {[equipados.cabeca, equipados.rosto].filter((x): x is string => !!x).map((id) => (
        <g key={id} transform="translate(129 107) scale(.93) translate(-128 -106)">{id === equipados.cabeca && <SombraAba id={id} />}<Peca id={id} /></g>
      ))}
    </svg>
    {equipados.moldura === 'mold-real' && (
      <svg class="mascot__acc acc-cintila" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
        {[[38, 70], [218, 70], [230, 205], [26, 205]].map(([x, y]) => <path key={x} transform={`translate(${x} ${y})`} d="M0 -10 L2.4 -2.4 10 0 2.4 2.4 0 10 -2.4 2.4 -10 0 -2.4 -2.4Z" fill="#fff6c7" />)}
      </svg>
    )}
    </>
  );
}
