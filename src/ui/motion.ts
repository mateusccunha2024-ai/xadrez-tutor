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

/* ---------- Efeitos: lógica pura (testada em motion.test.ts) ---------- */

/** Animações JS valem só se a classe `sem-animacao` não está no <html> e o sistema não pede menos movimento. */
export function efeitosPermitidos(root: { classList: { contains(c: string): boolean } } | null = typeof document !== 'undefined' ? document.documentElement : null): boolean {
  if (!root) return false;
  return !root.classList.contains('sem-animacao') && animacoesAtivas(true);
}

/** Suaviza o início e o fim (0..1 → 0..1). */
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/** Valor inteiro mostrado a `t` (0..1) de uma contagem de `de` até `para`. */
export function valorContado(de: number, para: number, t: number): number {
  return Math.round(de + (para - de) * easeOutCubic(t));
}

/** Duração da contagem: curta para saltos pequenos, no máximo 900 ms. */
export function duracaoContagem(de: number, para: number): number {
  const d = Math.abs(para - de);
  if (d === 0) return 0;
  return Math.min(900, 300 + Math.round(Math.sqrt(d) * 40));
}

/** Teto de partículas: menos em aparelhos fracos (poucos núcleos / pouca memória). */
export function limiteParticulas(pedido: number, nucleos = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined, memoriaGb = typeof navigator !== 'undefined' ? (navigator as { deviceMemory?: number }).deviceMemory : undefined): number {
  const teto = (nucleos !== undefined && nucleos <= 4) || (memoriaGb !== undefined && memoriaGb <= 2) ? 12 : 24;
  return Math.max(0, Math.min(Math.floor(pedido), teto));
}

/**
 * PRNG pequeno e determinístico para efeitos visuais. Cada cena recebe sua própria
 * instância; não usa estado global nem Math.random durante renderização.
 */
export function geradorAleatorio(seed: number): () => number {
  let estado = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Particula {
  /** Deslocamento final em px. */
  dx: number; dy: number;
  /** Giro final em graus. */
  rot: number;
  /** Atraso em ms. */
  atraso: number;
  /** Índice da cor (módulo do tamanho da paleta). */
  cor: number;
  /** Tamanho em px. */
  tam: number;
  forma: 'quadrado' | 'redondo';
}

/** Leque de partículas saindo para cima e caindo (gravidade simples). `rnd` injetável para teste. */
export function gerarParticulas(n: number, alcance = 120, rnd: () => number = Math.random): Particula[] {
  const out: Particula[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (-90 + (rnd() - 0.5) * 140) * (Math.PI / 180); // para cima, ±70°
    const forca = alcance * (0.55 + rnd() * 0.45);
    out.push({
      dx: Math.round(Math.cos(ang) * forca),
      dy: Math.round(Math.sin(ang) * forca + alcance * 0.55), // termina caindo
      rot: Math.round((rnd() - 0.5) * 720),
      atraso: Math.round(rnd() * 90),
      cor: Math.floor(rnd() * 1000),
      tam: 6 + Math.floor(rnd() * 5),
      forma: rnd() < 0.5 ? 'quadrado' : 'redondo',
    });
  }
  return out;
}

export interface Ponto { x: number; y: number }

/** Trajetória do "+N" de `de` até `para`: sobe um pouco, curva e some ao chegar. Só transform/opacity. */
export function trajetoriaVoo(de: Ponto, para: Ponto): { frames: { transform: string; opacity: number; offset: number }[]; duracao: number } {
  const dx = para.x - de.x;
  const dy = para.y - de.y;
  const dist = Math.hypot(dx, dy);
  const t = (x: number, y: number, s: number) => `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) scale(${s})`;
  return {
    duracao: Math.min(1100, 600 + Math.round(dist * 0.5)),
    frames: [
      { transform: t(0, 0, 0.6), opacity: 0, offset: 0 },
      { transform: t(dx * 0.05, -28, 1.15), opacity: 1, offset: 0.18 },
      { transform: t(dx * 0.35, dy * 0.25 - 36, 1), opacity: 1, offset: 0.45 },
      { transform: t(dx, dy, 0.55), opacity: 0, offset: 1 },
    ],
  };
}
