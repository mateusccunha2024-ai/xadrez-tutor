// Combo de puzzles: acertos seguidos na sessão (zera no erro). Lógica pura.

export interface PassoCombo {
  /** Acertos seguidos depois deste puzzle. */
  n: number;
  /** 3º, 6º, 9º… acerto seguido: "PERFEITO!". */
  perfeito: boolean;
  /** Errou depois de um combo de 2+: "quase!" discreto. */
  quase: boolean;
  /** Mostra o medidor (a partir de 2 seguidos). */
  medidor: boolean;
}

export const COMBO_SEGMENTOS = 3;

export function passoCombo(atual: number, acertou: boolean): PassoCombo {
  const n0 = Math.max(0, Math.floor(atual));
  if (!acertou) return { n: 0, perfeito: false, quase: n0 >= 2, medidor: false };
  const n = n0 + 1;
  return { n, perfeito: n % COMBO_SEGMENTOS === 0, quase: false, medidor: n >= 2 };
}

/** Segmentos acesos do medidor (1..3; enche de novo a cada 3). */
export function segmentosCombo(n: number): number {
  if (n <= 0) return 0;
  return ((Math.floor(n) - 1) % COMBO_SEGMENTOS) + 1;
}
