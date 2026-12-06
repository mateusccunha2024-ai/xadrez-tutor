// Parallax leve das peças: inclinação do celular (DeviceOrientation) vira deslocamento de poucos px.

/** Deslocamento máximo, em px. */
export const PARALAXE_MAX_PX = 3;
/** Inclinação (graus) que já dá o deslocamento máximo. */
const ALCANCE_GRAUS = 30;
/** Posição "de segurar o celular" (beta ≈ 45°) vira o ponto neutro. */
const BETA_NEUTRO = 45;

export function limitar(v: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-max, Math.min(max, v));
}

/** beta = frente/trás, gamma = esquerda/direita (graus). Resultado sempre dentro de ±max px. */
export function paralaxeDe(beta: number | null | undefined, gamma: number | null | undefined, max: number = PARALAXE_MAX_PX): { x: number; y: number } {
  const b = typeof beta === 'number' ? beta : BETA_NEUTRO;
  const g = typeof gamma === 'number' ? gamma : 0;
  return { x: limitar((g / ALCANCE_GRAUS) * max, max), y: limitar(((b - BETA_NEUTRO) / ALCANCE_GRAUS) * max, max) };
}

/** Suaviza o movimento: anda uma fração `k` do caminho até o alvo. */
export function suavizar(atual: number, alvo: number, k = 0.15): number {
  return atual + (alvo - atual) * k;
}

/** Liga o parallax em `el` (variáveis --px/--py). Devolve a função que desliga. */
export function ligarParalaxe(el: HTMLElement, alvo: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
  const passo = () => {
    raf = 0;
    x = suavizar(x, tx); y = suavizar(y, ty);
    el.style.setProperty('--px', `${x.toFixed(2)}px`);
    el.style.setProperty('--py', `${y.toFixed(2)}px`);
    if (Math.abs(tx - x) > 0.02 || Math.abs(ty - y) > 0.02) raf = requestAnimationFrame(passo);
  };
  const on = (e: Event) => {
    const o = e as DeviceOrientationEvent;
    const p = paralaxeDe(o.beta, o.gamma);
    tx = p.x; ty = p.y;
    if (!raf) raf = requestAnimationFrame(passo);
  };
  alvo.addEventListener('deviceorientation', on);
  return () => {
    alvo.removeEventListener('deviceorientation', on);
    if (raf) cancelAnimationFrame(raf);
    el.style.removeProperty('--px'); el.style.removeProperty('--py');
  };
}
