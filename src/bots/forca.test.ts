import { describe, expect, it } from 'vitest';
import { escolherPorForca, forcaDoRating, lanceComForca, type LinhaForca } from './forca';
import { BOTS_LIGA } from './liga';

// Posição inicial com notas inventadas: 2 lances bons, alguns médios e "entregas" de -300 a -350.
const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const NOTAS: Record<string, number> = { e2e4: 30, d2d4: 28, g1f3: 20, c2c4: 15, b1c3: 5, e2e3: 0, g2g3: -10, f2f3: -60, a2a4: -40, h2h4: -50, b2b4: -80, g2g4: -300, f2f4: -150, a2a3: -20, h2h3: -20, b1a3: -350, g1h3: -300, c2c3: -10, d2d3: 0, b2b3: -30 };
const LINHAS: LinhaForca[] = Object.entries(NOTAS).map(([uci, cp]) => ({ uci, scoreCp: cp, mate: null }));
const LEGAIS = Object.keys(NOTAS);
const MELHOR = 30;

/** rng determinístico (para o teste não oscilar). */
function rngSemente(s: number) { return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }

/** Perda média (cp) em relação ao melhor lance, em N sorteios. */
function perdaMedia(rating: number, n = 4000): number {
  const f = forcaDoRating(rating);
  const rng = rngSemente(rating + 7);
  let soma = 0;
  for (let i = 0; i < n; i++) soma += MELHOR - NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!];
  return soma / n;
}

describe('força dos bots por rating', () => {
  it('quanto maior o rating, menor o erro médio (sem degraus para trás)', () => {
    const ratings = [100, 300, 500, 700, 900, 1100, 1300, 1500, 1700, 1800, 2000, 2600, 3200];
    const perdas = ratings.map((r) => perdaMedia(r));
    for (let i = 1; i < perdas.length; i++) expect(perdas[i]).toBeLessThanOrEqual(perdas[i - 1] + 1);
    expect(perdas[0]).toBeGreaterThan(60); // o iniciante joga quase ao acaso
    expect(perdas[perdas.length - 1]).toBe(0); // o mais forte sempre o melhor
  });

  it('o bot iniciante entrega peça com frequência; o de 1700 quase nunca', () => {
    const entregas = (r: number) => {
      const f = forcaDoRating(r); const rng = rngSemente(3); let k = 0;
      for (let i = 0; i < 2000; i++) if (NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!] <= -300) k++;
      return k / 2000;
    };
    expect(entregas(100)).toBeGreaterThan(0.1);
    expect(entregas(1700)).toBeLessThan(0.01);
  });

  it('parâmetros acompanham o rating (acaso e temperatura descem; profundidade sobe)', () => {
    let ant = forcaDoRating(100);
    for (let r = 200; r <= 3200; r += 100) {
      const f = forcaDoRating(r);
      expect(f.acaso).toBeLessThanOrEqual(ant.acaso);
      if (f.temperatura > 0) expect(f.temperatura).toBeLessThanOrEqual(ant.temperatura);
      expect(f.depth).toBeGreaterThanOrEqual(ant.depth);
      ant = f;
    }
  });

  it('Liga: os 100 bots têm rating crescente, do 100 ao máximo', () => {
    for (let i = 1; i < BOTS_LIGA.length; i++) expect(BOTS_LIGA[i].rating).toBeGreaterThan(BOTS_LIGA[i - 1].rating);
    expect(BOTS_LIGA[0].rating).toBe(100);
  });

  it('lanceComForca: bot fraco pede todos os lances ao motor; o mais forte pede 1 e usa o melhor', async () => {
    const pedidos: { multiPv?: number; skill?: number }[] = [];
    const motor = { analyze: async (_f: string, o: { multiPv?: number; skill?: number }) => { pedidos.push(o); return { bestMove: 'e2e4', scoreCp: 30, mate: null, lines: LINHAS }; } };
    const fraco = await lanceComForca(motor, FEN, 500, undefined, () => 0.99);
    expect(LEGAIS).toContain(fraco);
    expect(pedidos[0].multiPv).toBe(20);
    expect(await lanceComForca(motor, FEN, 3200)).toBe('e2e4');
    expect(pedidos[1]).toMatchObject({ multiPv: 1, skill: 20 });
  });
});
