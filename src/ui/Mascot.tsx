import { useEffect, useState } from 'preact/hooks';
import { Acessorios } from './MascotAcessorios';
import { HansSvg } from './HansSvg';
import { lerEquipados, type Equipados } from '../platform/acessorios';
import { ESTADOS, estadoDeExpressao, type EstadoMascote, type Expression } from './mascotEstado';
import './mascot.css';

export type { Expression, EstadoMascote };
export const EXPRESSIONS: Expression[] = ['neutro', 'feliz', 'pensando', 'alerta'];
export { ESTADOS };

export interface MascotProps {
  expression?: Expression;
  /** Estado animado (parado, falando, pensando, comemorando, preocupado, apontando). Vence `expression`. */
  estado?: EstadoMascote;
  size?: number;
  /** true = só decoração (alt vazio). */
  decorative?: boolean;
  /** Acessórios a mostrar; padrão = os escolhidos pelo aluno no Perfil. */
  acessorios?: Equipados;
  /** Retrato: rosto e ombros em close, num quadro de cantos redondos (fala do Hans, como os professores do chess.com). */
  retrato?: boolean;
}

const STAR = 'M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z';

/**
 * Uma peça de efeito em SVG próprio, posicionada no quadro 0..100 do efeito.
 * Cada peça animada é um elemento HTML (o <svg>), não um filho dentro de um SVG grande:
 * transform/opacity em filhos de SVG rodam na thread principal e forçam layout a cada quadro;
 * no <svg> inteiro o navegador compõe na GPU (medido em npm run perf:anim).
 */
function Peca({ caixa: [x, y, w, h], classe, children }: { caixa: [number, number, number, number]; classe: string; children: preact.ComponentChildren }) {
  return (
    <svg class={classe} viewBox={`${x} ${y} ${w} ${h}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const STAR_CAIXA = (cx: number, cy: number): [number, number, number, number] => [cx - 8, cy - 8, 16, 16];
const PONTO = (cx: number, cy: number, r: number): [number, number, number, number] => [cx - r - 1, cy - r - 1, 2 * r + 2, 2 * r + 2];

/** Efeitos de cada estado (só opacity/transform; o CSS mostra o do estado atual com transição suave). */
function Efeitos() {
  return (
    <>
      <span class="mascot2__fx mascot2__fx--falando" aria-hidden="true">
        <Peca caixa={[86, 38, 10, 24]} classe="m2-onda m2-onda--1"><path d="M88 40 q6 10 0 20" /></Peca>
        <Peca caixa={[93, 31, 12, 38]} classe="m2-onda m2-onda--2"><path d="M95 33 q11 17 0 34" /></Peca>
      </span>
      <span class="mascot2__fx mascot2__fx--pensando" aria-hidden="true">
        <Peca caixa={PONTO(76, 24, 2.6)} classe="m2-ponto m2-ponto--1"><circle cx="76" cy="24" r="2.6" /></Peca>
        <Peca caixa={PONTO(84, 15, 3.6)} classe="m2-ponto m2-ponto--2"><circle cx="84" cy="15" r="3.6" /></Peca>
        <Peca caixa={PONTO(93, 6, 5)} classe="m2-ponto m2-ponto--3"><circle cx="93" cy="6" r="5" /></Peca>
      </span>
      <span class="mascot2__fx mascot2__fx--comemorando" aria-hidden="true">
        <Peca caixa={STAR_CAIXA(12, 18)} classe="m2-brilho m2-brilho--1"><path transform="translate(12 18)" d={STAR} /></Peca>
        <Peca caixa={STAR_CAIXA(88, 12)} classe="m2-brilho m2-brilho--2"><path transform="translate(88 12)" d={STAR} /></Peca>
        <Peca caixa={STAR_CAIXA(95, 50)} classe="m2-brilho m2-brilho--3"><path transform="translate(95 50)" d={STAR} /></Peca>
      </span>
      <span class="mascot2__fx mascot2__fx--preocupado" aria-hidden="true">
        <Peca caixa={[77, 13, 14, 16]} classe="m2-gota"><path transform="translate(84 22)" d="M0 -8 C4 -2 6 2 0 6 C-6 2 -4 -2 0 -8 Z" /></Peca>
      </span>
      <span class="mascot2__fx mascot2__fx--apontando" aria-hidden="true">
        <Peca caixa={[68, 41, 26, 22]} classe="m2-seta"><path d="M70 52 H92 M83 43 L92 52 L83 61" /></Peca>
      </span>
    </>
  );
}

/** Mascote "Clever Hans" com estados animados e troca suave entre eles. */
export function Mascot({ expression = 'neutro', estado, size = 64, decorative = false, acessorios, retrato = false }: MascotProps) {
  const eq = acessorios ?? lerEquipados(typeof localStorage === 'undefined' ? null : localStorage);
  const st = estado ?? estadoDeExpressao(expression);
  // as animações só começam com a imagem pronta e a tela já assentada: se começarem no meio da
  // entrada da tela, o Chrome às vezes as deixa fora da GPU para sempre (estilo recalculado a cada quadro)
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let r = 0;
    const t = setTimeout(() => { r = requestAnimationFrame(() => setPronto(true)); }, 300);
    return () => { clearTimeout(t); cancelAnimationFrame(r); };
  }, []);
  const pisca = useVida(st);
  return (
    <span
      class={`mascot-wrap mascot2${pronto ? ' mascot2--pronto' : ''}${retrato ? ' mascot2--retrato' : ''}`}
      data-estado={st}
      data-pisca={pisca ? '' : undefined}
      style={{ width: size, height: size }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Clever Hans, ${st}`}
    >
      <span class="mascot2__pose">
        <span class="mascot2__corpo">
          {retrato ? (
            <span class="mascot2__janela"><span class="mascot2__zoom">
              <HansSvg estado={st} size={size} />
              {Object.values(eq).some(Boolean) && <Acessorios equipados={eq} />}
            </span></span>
          ) : (
            <>
              <HansSvg estado={st} size={size} />
              {Object.values(eq).some(Boolean) && <Acessorios equipados={eq} />}
            </>
          )}
        </span>
      </span>
      <Efeitos />
    </span>
  );
}

/** Sem animação: opção do app (html.sem-animacao) ou pedido do sistema. */
function semMovimento(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.documentElement.classList.contains('sem-animacao')) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Piscar a cada 3–6 s, por timer: o atributo fica ligado só ~0,2 s e a transição é curta, então entre um piscar e outro o SVG fica parado. */
function useVida(estado: EstadoMascote): boolean {
  const [pisca, setPisca] = useState(false);
  useEffect(() => {
    if (semMovimento() || (estado as string) === 'dormindo') return;
    let vivo = true;
    const ts: ReturnType<typeof setTimeout>[] = [];
    const depois = (ms: number, f: () => void) => { ts.push(setTimeout(() => { if (vivo) f(); }, ms)); };
    const ciclo = () => {
      depois(3000 + Math.random() * 3000, () => {
        setPisca(true);
        depois(180, () => setPisca(false));
        ciclo();
      });
    };
    ciclo();
    return () => { vivo = false; ts.forEach(clearTimeout); };
  }, [estado]);
  return pisca;
}
