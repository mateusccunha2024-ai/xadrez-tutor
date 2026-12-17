import type { Equipados } from '../platform/acessorios';
import { PecaHist } from './MascotHistoria';

/**
 * Acessórios do Clever Hans (desenhos originais em SVG, caixa 256x256, a mesma do HansSvg).
 * Estilo único (redesenho de 12/2026): cor base + sombra do lado direito/baixo + um reflexo no alto à esquerda
 * (a luz quente do palco) + contorno fino da mesma cor, mais escura. Tudo em formas chapadas com opacidade,
 * sem gradiente nem clipPath com id (as vitrines mostram dezenas de Hans na mesma página).
 * Medidas do Hans "cinema" nesta caixa (antes da escala .93 da cabeça): topo do cabelo y 36, cabelo de x 81 a 171,
 * linha do cabelo y 68, olhos em (109,106) e (145,106), orelhas em x 83 e 167, gola em y ~186.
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
const folhaLouro = (g: number) => ({ x: Math.round((128 + 48 * Math.cos((g * Math.PI) / 180)) * 10) / 10, y: Math.round((84 + 48 * Math.sin((g * Math.PI) / 180)) * 10) / 10 });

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
          <F c="vermelho" d="M82 70Q128 52 174 70L175 82Q128 64 81 82Z" />
          <S c="vermelho" d="M150 60Q164 64 174.5 70L175 82Q164 76 150 72Z" />
          <path d="M82 76Q128 58 174.5 76" stroke="#fff" stroke-width="2" fill="none" opacity=".85" />
          <B d="M86 71Q108 62 126 60L126 63Q108 65 86 74Z" o={0.3} />
          <g class="acc-balanca" style={{ transformOrigin: '174px 76px' }}>
            <F c="vermelho" d="M172 72Q186 74 198 66Q194 80 180 84Z" w={1.4} />
            <F c="vermelho" d="M172 80Q186 86 192 102Q182 96 172 90Z" w={1.4} />
            <S c="vermelho" d="M176 84Q186 90 192 102Q182 96 174 90Z" />
            <circle cx="174" cy="76" r="5" fill={base('vermelho')} stroke={borda('vermelho')} stroke-width="1.4" />
          </g>
        </g>
      );
    case 'cartola':
      return (
        <g>
          <F c="tinta" d="M73 66C73 59 183 59 183 66C183 74 73 74 73 66Z" />
          <F c="tinta" d="M99 64L96 13Q128 6 160 13L157 64Q128 70 99 64Z" />
          <S c="tinta" d="M144 10Q153 11 160 13L157 64Q151 66 143 67Z" />
          <L c="tinta" d="M101 15Q104 14 108 13.5L109 65Q105 64.6 102 64Z" o={0.9} />
          <path d="M98.4 50Q128 55 157.6 50L157 62Q128 67 99.1 62Z" fill={base('vinho')} stroke={borda('vinho')} stroke-width="1.2" />
          <path d="M98.6 52Q128 57 157.5 52" stroke={luz('vinho')} stroke-width="1.4" fill="none" />
          <ellipse cx="128" cy="12.5" rx="31.5" ry="5.5" fill={luz('tinta')} stroke={borda('tinta')} stroke-width="1.6" />
          <B d="M80 64Q128 58 176 64Q128 61 80 66Z" o={0.18} />
        </g>
      );
    case 'capelo':
      return (
        <g>
          <F c="marinho" d="M90 70Q91 52 128 50Q165 52 166 70Q128 80 90 70Z" />
          <S c="marinho" d="M146 52Q165 54 166 70Q156 74 146 75Z" />
          <path d="M62 46L128 68L194 46V50L128 72L62 50Z" fill={sombra('marinho')} stroke={borda('marinho')} stroke-width="1.4" stroke-linejoin="round" />
          <F c="marinho" d="M62 46L128 24L194 46L128 68Z" />
          <L c="marinho" d="M62 46L128 24L128 33L80 47Z" o={0.9} />
          <circle cx="128" cy="46" r="3.6" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1" />
          <g class="acc-balanca" style={{ transformOrigin: '128px 46px' }}>
            <path d="M128 46L176 57V82" stroke={base('ouro')} stroke-width="2.4" fill="none" stroke-linejoin="round" />
            <F c="ouro" d="M172 80H180L182 98Q176 101 170 98Z" w={1.2} />
            <S c="ouro" d="M177 81H180L182 98Q179 99.5 177 99.6Z" />
          </g>
        </g>
      );
    case 'coroa':
      return (
        <g>
          <F c="ouro" d="M88 66L84 30L106 47L128 20L150 47L172 30L168 66Q128 74 88 66Z" />
          <S c="ouro" d="M128 20L150 47L172 30L168 66Q150 70 128 70.5Z" />
          <L c="ouro" d="M84 30L106 47L98 66L88 66Z" o={0.85} />
          <F c="ouro" d="M87 60Q128 68 169 60L168.5 70Q128 78 87.5 70Z" w={1.4} />
          <path d="M88 62Q128 70 168.6 62" stroke={luz('ouro')} stroke-width="1.4" fill="none" />
          <ellipse cx="128" cy="68" rx="5" ry="4.4" fill="#b3283f" stroke="#5c1020" stroke-width="1.2" />
          <ellipse cx="107" cy="66.2" rx="3.6" ry="3.2" fill="#2d5fa8" stroke="#16305c" stroke-width="1.1" />
          <ellipse cx="149" cy="66.2" rx="3.6" ry="3.2" fill="#2d5fa8" stroke="#16305c" stroke-width="1.1" />
          <g class="acc-brilho">
            {[[84, 30], [128, 20], [172, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={base('creme')} stroke={borda('creme')} stroke-width="1.1" />)}
            <circle cx="126.6" cy="66.6" r="1.3" fill="#fff" opacity=".8" />
          </g>
        </g>
      );
    case 'boina':
      return (
        <g transform="rotate(-6 128 64)">
          <F c="marinho" d="M74 60C70 42 104 34 132 36C166 38 186 48 182 62C178 72 150 72 128 72C102 72 78 70 74 60Z" />
          <S c="marinho" d="M150 40C170 44 184 52 182 62C178 72 156 72 140 72C152 64 156 52 150 40Z" />
          <B d="M84 52C88 44 104 40 120 39C104 44 94 48 88 56Z" o={0.22} />
          <F c="tinta" d="M86 66Q128 78 170 66L171 75Q128 87 85 75Z" w={1.4} />
          <path d="M126 36.5V30.5" stroke={borda('marinho')} stroke-width="4" stroke-linecap="round" />
          <g transform="translate(152 56)">
            <circle r="5.6" fill={base('ouro')} stroke={borda('ouro')} stroke-width="1.1" />
            <path d="M0 -3.4a1.5 1.5 0 1 1 0 .01M-1.3 -1.2h2.6l.6 2.6h1.1v1.4h-6v-1.4h1.1Z" fill={borda('ouro')} />
          </g>
        </g>
      );
    case 'mago':
      return (
        <g>
          <F c="roxo" d="M68 66C68 58 188 58 188 66C188 75 68 75 68 66Z" />
          <F c="roxo" d="M96 64Q108 34 132 8Q140 0 150 2Q146 10 146 22Q148 44 160 64Q128 72 96 64Z" />
          <S c="roxo" d="M140 6Q146 2 150 2Q146 10 146 22Q148 44 160 64Q152 66.5 144 67Q138 40 140 6Z" />
          <L c="roxo" d="M99 63Q110 36 128 14Q116 38 110 64.6Z" o={0.8} />
          <F c="ouro" d="M97.5 58Q128 66 158.4 58L160.5 64.4Q128 72.4 95.6 64.4Z" w={1.2} />
          <g class="acc-brilho">
            <path d={estrela4(132, 32, 6)} fill={base('ouro')} />
            <path d={estrela4(118, 48, 4)} fill={base('creme')} />
            <circle cx="142" cy="46" r="1.8" fill={base('creme')} />
          </g>
        </g>
      );
    case 'gorro':
      return (
        <g>
          <F c="floresta" d="M82 80C82 30 174 30 174 80Z" />
          <S c="floresta" d="M146 38C166 46 174 60 174 80H150C152 64 152 50 146 38Z" />
          {[96, 108, 120, 132, 144, 156].map((x) => <path key={x} d={`M${x} 76Q${x + (x - 128) * 0.12} 54 ${128 + (x - 128) * 0.6} 36`} stroke={sombra('floresta')} stroke-width="1.4" fill="none" opacity=".7" />)}
          <B d="M92 66C92 48 104 38 118 35C106 42 98 52 97 66Z" o={0.18} />
          <F c="floresta" d="M80 76Q128 66 176 76V88Q128 78 80 88Z" />
          <S c="floresta" d="M152 71Q166 72.5 176 76V88Q166 85 152 83Z" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => <path key={i} d={`M${85 + i * 8.6} ${76.6 - Math.sin((i / 10) * Math.PI) * 5}v10`} stroke={sombra('floresta')} stroke-width="1.6" opacity=".8" />)}
          <g class="acc-balanca" style={{ transformOrigin: '128px 38px' }}>
            <circle cx="128" cy="30" r="10.5" fill={base('creme')} stroke={borda('creme')} stroke-width="1.4" />
            <path d="M133 22a10.5 10.5 0 0 1 2 16a10 10 0 0 1-12 1a12 12 0 0 0 10-17Z" fill={sombra('creme')} />
            <circle cx="124" cy="26.5" r="3" fill="#fff" opacity=".8" />
          </g>
        </g>
      );
    case 'fone':
      return (
        <g>
          <path d="M83 104C76 34 180 34 173 104" stroke={borda('tinta')} stroke-width="10.5" fill="none" stroke-linecap="round" />
          <path d="M83 104C76 34 180 34 173 104" stroke={base('tinta')} stroke-width="7.5" fill="none" stroke-linecap="round" />
          <path d="M90 66C98 46 114 40 128 39.5" stroke={luz('tinta')} stroke-width="2" fill="none" stroke-linecap="round" />
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(256 0) scale(-1 1)' : undefined}>
              <F c="tinta" d="M72 98Q72 92 79 92H87Q92 92 92 98V126Q92 132 87 132H79Q72 132 72 126Z" />
              <path d="M87 94Q91 95 91 99V125Q91 130 87 130Z" fill={sombra('tinta')} />
              <path d="M75.5 100v22" stroke={luz('tinta')} stroke-width="2" stroke-linecap="round" />
              <circle class="acc-brilho" cx="79" cy="125" r="1.8" fill={base('petroleo')} />
            </g>
          ))}
          <path d="M76 96Q82 92 88 96" stroke={base('petroleo')} stroke-width="1.6" fill="none" />
          <path d="M180 96Q174 92 168 96" stroke={base('petroleo')} stroke-width="1.6" fill="none" />
        </g>
      );
    case 'laco':
      return (
        <g>
          <F c="vermelho" d="M83 84C82 34 174 34 173 84Q128 70 83 84Z" />
          <S c="vermelho" d="M146 40C166 48 173 62 173 84Q160 79 150 77C152 62 152 52 146 40Z" />
          <B d="M93 66C93 50 105 40 120 37C108 44 100 54 98 68Z" o={0.2} />
          {[[100, 56], [116, 46], [134, 44], [150, 52], [108, 70], [126, 62], [144, 66], [160, 64]].map(([x, y]) => <g key={`${x}-${y}`} fill={base('creme')} opacity=".9"><circle cx={x} cy={y} r="2.2" /><circle cx={x + 3.5} cy={y + 3} r=".9" /></g>)}
          <path d="M84 82Q128 68 172 82" stroke={sombra('vermelho')} stroke-width="2" fill="none" />
          <g class="acc-balanca" style={{ transformOrigin: '172px 80px' }}>
            <F c="vermelho" d="M170 76Q186 70 194 74Q186 84 172 84Z" w={1.4} />
            <F c="vermelho" d="M170 82Q184 92 188 106Q178 100 170 90Z" w={1.4} />
            <S c="vermelho" d="M174 88Q184 94 188 106Q178 100 172 92Z" />
            <ellipse cx="172" cy="80" rx="5" ry="5.5" fill={base('vermelho')} stroke={borda('vermelho')} stroke-width="1.4" />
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
          <F c="azul" d="M84 78C84 32 172 32 172 78Z" />
          <S c="azul" d="M146 38C164 46 172 60 172 78H150C152 62 152 50 146 38Z" />
          <path d="M128 36V76M104 42Q100 58 100 77M152 42Q156 58 156 77" stroke={sombra('azul')} stroke-width="1.4" fill="none" />
          <B d="M94 64C94 48 104 40 118 37C106 44 100 54 99 66Z" o={0.22} />
          <F c="azul" d="M82 74Q128 62 174 74L178 82Q128 98 78 82Z" />
          <path d="M84 78Q128 92 172 78L178 82Q128 98 78 82Z" fill={sombra('azul')} />
          <circle cx="128" cy="35" r="4" fill={sombra('azul')} stroke={borda('azul')} stroke-width="1.2" />
        </g>
      );
    case 'louros':
      return (
        <g class="acc-brilho">
          {[0, 1].map((lado) => (
            <g key={lado} transform={lado ? 'translate(256 0) scale(-1 1)' : undefined}>
              <path d={`M${folhaLouro(166).x} ${folhaLouro(166).y}A48 48 0 0 1 ${folhaLouro(262).x} ${folhaLouro(262).y}`} stroke={sombra('ouro')} stroke-width="2.2" fill="none" stroke-linecap="round" />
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

export function Acessorios({ equipados }: { equipados: Equipados }) {
  return (
    <>
    <svg class="mascot__acc" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      {equipados.efeito && <Peca id={equipados.efeito} />}
      {equipados.moldura && (MOLDURAS_NOVAS.includes(equipados.moldura) ? <Peca id={equipados.moldura} /> : <g transform="translate(128 146) scale(.9167) translate(-128 -128)"><Peca id={equipados.moldura} /></g>)}
      {equipados.pescoco && <g transform="translate(129 178) scale(.93) translate(-128 -182)"><Peca id={equipados.pescoco} /></g>}
      {[equipados.cabeca, equipados.rosto].filter((x): x is string => !!x).map((id) => (
        <g key={id} transform="translate(129 107) scale(.93) translate(-128 -106)"><Peca id={id} /></g>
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
