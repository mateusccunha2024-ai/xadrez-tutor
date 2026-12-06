// Animações: liga/desliga pela classe `sem-animacao` no <html> (o CSS em motion.css faz o resto).
// `prefers-reduced-motion: reduce` também desliga (via media query no CSS e em animacoesAtivas).

export function aplicarAnimacoes(ligado: boolean, root: { classList: { toggle(c: string, f?: boolean): boolean } } = document.documentElement): boolean {
  root.classList.toggle('sem-animacao', !ligado);
  return ligado;
}

/** Vale para JS (ex.: chessground): setting ligado e sem pedido de movimento reduzido do sistema. */
export function animacoesAtivas(ligado: boolean): boolean {
  const reduzido = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return ligado && !reduzido;
}

/** Classes de ajuste fino de layout conforme a escala (rótulos da barra, trilho do tablet, altura do tabuleiro). */
export function classesEscala(fonte: number, layout: number): { grande: boolean; maior: boolean } {
  const m = Math.max(fonte, layout);
  return { grande: m >= 108 && m < 120, maior: m >= 120 };
}

interface RaizEscala { classList: { toggle(c: string, f?: boolean): boolean }; style: { setProperty(k: string, v: string): void } }
/** Fonte e layout em %: variáveis --fs-k e --ui no <html> (usadas em motion.css). */
export function aplicarEscala(fonte: number, layout: number, root: RaizEscala = document.documentElement): void {
  root.style.setProperty('--fs-k', String(fonte / 100));
  root.style.setProperty('--ui', String(layout / 100));
  const c = classesEscala(fonte, layout);
  root.classList.toggle('tam-grande', c.grande);
  root.classList.toggle('tam-maior', c.maior);
}
