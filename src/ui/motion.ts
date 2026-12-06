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

/** Tamanho do texto/interface: classe `tam-grande` ou `tam-maior` no <html> (tokens em motion.css). */
export function aplicarTamanho(t: string, root: { classList: { toggle(c: string, f?: boolean): boolean } } = document.documentElement): void {
  root.classList.toggle('tam-grande', t === 'grande');
  root.classList.toggle('tam-maior', t === 'maior');
}
