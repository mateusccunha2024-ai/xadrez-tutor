// Confete leve para recompensas (subiu de nível, baú, conquista). Sem biblioteca, sem canvas:
// poucos <i> com animação CSS de transform/opacity, removidos ao terminar.
//
// Uso:
//   import { dispararConfete } from '../ui/Confete';
//   dispararConfete();                                  // do centro de cima da tela
//   dispararConfete({ origem: botaoEl, quantidade: 18 }); // a partir de um elemento
//   dispararConfete({ origem: { x: 120, y: 300 } });     // a partir de um ponto (px da janela)
// Não faz nada com "Animações" desligado ou prefers-reduced-motion.
import { efeitosPermitidos, gerarParticulas, limiteParticulas, type Ponto } from './motion';

export interface OpcoesConfete {
  /** Elemento ou ponto (px da janela) de onde sai. Padrão: topo central da tela. */
  origem?: Element | Ponto;
  /** Quantas partículas (limitado a 24, ou 12 em aparelho fraco). Padrão 18. */
  quantidade?: number;
  /** Cores CSS. Padrão: cores do tema (accent + selos de lance). */
  cores?: string[];
  /** Distância máxima em px. Padrão 130. */
  alcance?: number;
}

const CORES_PADRAO = ['var(--accent)', 'var(--mv-imprecisao)', 'var(--mv-otimo)', 'var(--mv-erro)', 'var(--focus)'];

function pontoDe(origem: OpcoesConfete['origem']): Ponto {
  if (origem && 'getBoundingClientRect' in origem) {
    const r = origem.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  if (origem) return origem;
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.3 };
}

/** Dispara o confete. Devolve quantas partículas foram criadas (0 se animações estão desligadas). */
export function dispararConfete(op: OpcoesConfete = {}): number {
  if (typeof document === 'undefined' || !efeitosPermitidos()) return 0;
  const n = limiteParticulas(op.quantidade ?? 18);
  if (n === 0) return 0;
  const cores = op.cores?.length ? op.cores : CORES_PADRAO;
  const { x, y } = pontoDe(op.origem);
  const caixa = document.createElement('div');
  caixa.className = 'xt-confete';
  caixa.setAttribute('aria-hidden', 'true');
  caixa.style.left = `${Math.round(x)}px`;
  caixa.style.top = `${Math.round(y)}px`;
  for (const p of gerarParticulas(n, op.alcance ?? 130)) {
    const el = document.createElement('i');
    el.className = p.forma === 'redondo' ? 'xt-confete__p xt-confete__p--r' : 'xt-confete__p';
    el.style.cssText = `--dx:${p.dx}px;--dy:${p.dy}px;--rot:${p.rot}deg;--cor:${cores[p.cor % cores.length]};width:${p.tam}px;height:${p.tam}px;animation-delay:${p.atraso}ms`;
    caixa.appendChild(el);
  }
  document.body.appendChild(caixa);
  window.setTimeout(() => caixa.remove(), 1400);
  return n;
}
