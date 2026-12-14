/** Glicko-2 (Glickman, 2013), próprio. Cada partida valendo é um período de avaliação. */
export interface Rating {
  rating: number;
  rd: number;
  vol: number;
}
export interface Jogo {
  rating: number;
  rd: number;
  score: number; // 1 vitória, 0.5 empate, 0 derrota
}

/** Conta nova começa com 100 em cada ritmo (o Glicko só usa diferenças, a escala continua igual). */
export const INICIAL: Rating = { rating: 100, rd: 350, vol: 0.06 };
const ESCALA = 173.7178;
const TAU = 0.5;
const EPS = 1e-6;

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const E = (mu: number, muJ: number, phiJ: number) => 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));

export function esperado(a: Rating, b: Rating): number {
  return E((a.rating - 1500) / ESCALA, (b.rating - 1500) / ESCALA, b.rd / ESCALA);
}

export function atualizar(p: Rating, jogos: Jogo[], tau = TAU): Rating {
  const mu = (p.rating - 1500) / ESCALA;
  const phi = p.rd / ESCALA;
  const sigma = p.vol;
  if (!jogos.length) {
    return { rating: p.rating, rd: Math.min(350, ESCALA * Math.sqrt(phi * phi + sigma * sigma)), vol: sigma };
  }
  let somaV = 0;
  let somaD = 0;
  for (const j of jogos) {
    const muJ = (j.rating - 1500) / ESCALA;
    const gj = g(j.rd / ESCALA);
    const e = E(mu, muJ, j.rd / ESCALA);
    somaV += gj * gj * e * (1 - e);
    somaD += gj * (j.score - e);
  }
  const v = 1 / somaV;
  const delta = v * somaD;
  const a = Math.log(sigma * sigma);
  const f = (x: number) => {
    const ex = Math.exp(x);
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (tau * tau);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else {
    let k = 1;
    while (f(a - k * tau) < 0) k++;
    B = a - k * tau;
  }
  let fA = f(A);
  let fB = f(B);
  let n = 0;
  while (Math.abs(B - A) > EPS && n++ < 100) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else fA /= 2;
    B = C;
    fB = fC;
  }
  const novoSigma = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + novoSigma * novoSigma);
  const novoPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const novoMu = mu + novoPhi * novoPhi * somaD;
  return {
    rating: Math.max(100, ESCALA * novoMu + 1500),
    rd: Math.min(350, Math.max(30, ESCALA * novoPhi)),
    vol: novoSigma,
  };
}

/** Faixa de rating aceita na fila: 100 no início, +50 a cada 10 s de espera, no máximo 500. */
export function faixaFila(esperaMs: number): number {
  return Math.min(500, 100 + 50 * Math.floor(esperaMs / 10_000));
}
