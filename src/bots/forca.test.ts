import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { escolherPorForca, forcaDoPerfil, forcaDoRating, lanceComForca, lanceDoBot, lancesLegais, perfilDaPersonalidade, perfilDoNivel, RATING_HUMANO, type LinhaForca, type PerfilBot } from './forca';
import { BOTS_LIGA } from './liga';
import { PERSONALIDADES } from './personalities';
import { LEVELS } from '../chess/levels';
import { STOCKFISH_RATING } from '../screens/play/state';
import { cpDe, linhasCache, motorDeBrinquedo, posicoesDeTeste, rngSemente, type PedidoMotor } from './testkit';

// Posição inicial com notas inventadas: 2 lances bons, alguns médios e "entregas" de -300 a -350.
const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const NOTAS: Record<string, number> = { e2e4: 30, d2d4: 28, g1f3: 20, c2c4: 15, b1c3: 5, e2e3: 0, g2g3: -10, f2f3: -60, a2a4: -40, h2h4: -50, b2b4: -80, g2g4: -300, f2f4: -150, a2a3: -20, h2h3: -20, b1a3: -350, g1h3: -300, c2c3: -10, d2d3: 0, b2b3: -30 };
const LINHAS: LinhaForca[] = Object.entries(NOTAS).map(([uci, cp]) => ({ uci, scoreCp: cp, mate: null }));
const LEGAIS = Object.keys(NOTAS);
const MELHOR = 30;

/** Perda média (cp) em relação ao melhor lance, em N sorteios. */
function perdaMedia(rating: number, n = 4000): number {
  const f = forcaDoRating(rating);
  const rng = rngSemente(rating + 7);
  let soma = 0;
  for (let i = 0; i < n; i++) soma += MELHOR - NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!];
  return soma / n;
}

describe('curva de força por rating', () => {
  it('quanto maior o rating, menor o erro médio (sem degraus para trás)', () => {
    const ratings = [100, 300, 500, 700, 900, 1100, 1300, 1500, 1700, 1800, 2000, 2600, 3200];
    const perdas = ratings.map((r) => perdaMedia(r));
    for (let i = 1; i < perdas.length; i++) expect(perdas[i]).toBeLessThanOrEqual(perdas[i - 1] + 1);
    expect(perdas[0]).toBeGreaterThan(40); // o iniciante erra bastante
    expect(perdas[perdas.length - 1]).toBe(0); // o mais forte sempre o melhor
  }, 30_000);

  it('o iniciante NÃO joga ao acaso o tempo todo: escolhe lances razoáveis na maioria das vezes', () => {
    const f = forcaDoRating(100);
    const rng = rngSemente(5);
    let razoaveis = 0, entregas = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const cp = NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!];
      if (cp >= MELHOR - 60) razoaveis++;
      if (cp <= -300) entregas++;
    }
    expect(razoaveis / N).toBeGreaterThan(0.5); // aleatório puro daria 8/20 = 40%
    expect(entregas / N).toBeGreaterThan(0.01); // ... mas às vezes entrega peça
    expect(entregas / N).toBeLessThan(0.25);
  }, 30_000);

  it('o bot de 1700 quase nunca entrega peça', () => {
    const f = forcaDoRating(1700); const rng = rngSemente(3); let k = 0;
    for (let i = 0; i < 2000; i++) if (NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!] <= -300) k++;
    expect(k / 2000).toBeLessThan(0.01);
  });

  it('parâmetros acompanham o rating (tolerância, distração e temperatura descem; profundidade sobe)', () => {
    let ant = forcaDoRating(100);
    for (let r = 200; r <= 3200; r += 100) {
      const f = forcaDoRating(r);
      expect(f.tolerancia).toBeLessThanOrEqual(ant.tolerancia);
      expect(f.distracao).toBeLessThanOrEqual(ant.distracao);
      expect(f.acaso).toBeLessThanOrEqual(ant.acaso);
      expect(f.temperatura).toBeLessThanOrEqual(ant.temperatura);
      expect(f.depth).toBeGreaterThanOrEqual(ant.depth);
      expect(f.movetimeMs).toBeGreaterThanOrEqual(ant.movetimeMs);
      if (r <= RATING_HUMANO || ant.multiPv === 1) expect(f.skill).toBeGreaterThanOrEqual(ant.skill);
      ant = f;
    }
    // acima do limite humano o Stockfish escolhe sozinho
    expect(forcaDoRating(RATING_HUMANO + 100).multiPv).toBe(1);
    expect(forcaDoRating(3200)).toMatchObject({ skill: 20, tolerancia: 0, distracao: 0, acaso: 0 });
  });
});

describe('forcaDoPerfil: cada ajuste do perfil vale', () => {
  it('sem ajustes é a curva do rating', () => {
    expect(forcaDoPerfil(900)).toEqual(forcaDoRating(900));
  });
  it('multiPv, depth, movetimeMs, skill, tolerancia e distracao informados substituem os da curva', () => {
    const f = forcaDoPerfil(1000, { multiPv: 3, depth: 9, movetimeMs: 1234, skill: 7, tolerancia: 33, distracao: 0.5 });
    expect(f).toMatchObject({ multiPv: 3, depth: 9, movetimeMs: 1234, skill: 7, tolerancia: 33, distracao: 0.5 });
    expect(f.temperatura).toBeLessThanOrEqual(33); // janela estreita não sorteia "quente"
  });
  it('valores fora do limite são limitados', () => {
    expect(forcaDoPerfil(1000, { skill: 99 }).skill).toBe(20);
    expect(forcaDoPerfil(1000, { skill: -3 }).skill).toBe(0);
    expect(forcaDoPerfil(1000, { distracao: 4 }).distracao).toBe(1);
  });
  it('distração em bot forte ganha um teto de erro (senão não haveria deslize possível)', () => {
    expect(forcaDoPerfil(2500, { distracao: 0.1 }).erroMax).toBeGreaterThan(0);
  });
});

describe('lanceDoBot', () => {
  it('bot fraco pede muitas linhas ao motor; o mais forte pede 1 e usa o melhor', async () => {
    const pedidos: { multiPv?: number; skill?: number }[] = [];
    const motor = { analyze: async (_f: string, o: { multiPv?: number; skill?: number }) => { pedidos.push(o); return { bestMove: 'e2e4', scoreCp: 30, mate: null, lines: LINHAS }; } };
    const fraco = await lanceComForca(motor, FEN, 500, undefined, () => 0.99);
    expect(LEGAIS).toContain(fraco);
    expect(pedidos[0].multiPv).toBe(20); // todos os 20 lances legais, já que a curva pede mais que isso
    expect(await lanceComForca(motor, FEN, 3200)).toBe('e2e4');
    expect(pedidos[1]).toMatchObject({ multiPv: 1, skill: 20 });
  });

  it('personalidades e níveis: o motor recebe exatamente profundidade, tempo, skill e linhas do perfil', async () => {
    const conferir = async (perfil: PerfilBot, esperado: { depth: number; movetimeMs: number; skill: number; multiPv: number }) => {
      const pedidos: PedidoMotor[] = [];
      await lanceDoBot(motorDeBrinquedo(pedidos), FEN, perfil, () => 0.99);
      expect(pedidos).toHaveLength(1);
      expect(pedidos[0]).toMatchObject(esperado);
    };
    for (const p of PERSONALIDADES) await conferir(perfilDaPersonalidade(p), { depth: p.depth, movetimeMs: p.movetimeMs, skill: p.skill, multiPv: Math.min(p.multiPv, 20) });
    for (const b of [BOTS_LIGA[0], BOTS_LIGA[30], BOTS_LIGA[60], BOTS_LIGA[99]]) await conferir(perfilDaPersonalidade(b), { depth: b.depth, movetimeMs: b.movetimeMs, skill: b.skill, multiPv: Math.min(b.multiPv, 20) });
    for (const lv of LEVELS) await conferir(perfilDoNivel(lv.id, STOCKFISH_RATING[lv.id]), { depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill, multiPv: Math.min(forcaDoRating(STOCKFISH_RATING[lv.id]).multiPv, 20) });
  });

  it('o estilo (pesos) muda a escolha: agressivo pega o xeque, defensivo o lance seguro, na mesma janela', () => {
    // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6: Qxf7# existe
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const linhas: LinhaForca[] = [{ uci: 'g1f3', scoreCp: 40, mate: null }, { uci: 'h5f7', scoreCp: 25, mate: null }];
    const rex = PERSONALIDADES.find((p) => p.id === 'rex')!;
    const dora = PERSONALIDADES.find((p) => p.id === 'dora')!;
    const f = { ...forcaDoPerfil(1250, perfilDaPersonalidade(rex).ajustes), acaso: 0, distracao: 0, temperatura: 0 };
    expect(escolherPorForca(fen, linhas, lancesLegais(fen), f, rex.pesos, () => 0.5)).toBe('h5f7');
    expect(escolherPorForca(fen, linhas, lancesLegais(fen), { ...f, tolerancia: 90 }, dora.pesos, () => 0.5)).toBe('g1f3');
  });

  it('nunca sai da janela de tolerância sem distração (nem em mate)', () => {
    const f = { ...forcaDoPerfil(1700, { multiPv: 5, tolerancia: 28, distracao: 0 }), acaso: 0 };
    const rng = rngSemente(9);
    for (let i = 0; i < 500; i++) expect(NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!]).toBeGreaterThanOrEqual(MELHOR - 28);
  });

  it('o deslize é plausível: nunca custa mais que erroMax', () => {
    const f = { ...forcaDoRating(900), acaso: 0, distracao: 1, erroMax: 100 };
    const rng = rngSemente(2);
    for (let i = 0; i < 500; i++) expect(NOTAS[escolherPorForca(FEN, LINHAS, LEGAIS, f, undefined, rng)!]).toBeGreaterThanOrEqual(MELHOR - 100);
  });

  it('um único lance legal sai sem acionar o motor', async () => {
    const fen = '7k/7P/5K2/6Q1/8/8/8/8 b - - 0 1';
    expect(lancesLegais(fen)).toHaveLength(1);
    let chamou = false;
    const lance = await lanceDoBot({ analyze: async () => { chamou = true; return { bestMove: null, scoreCp: 0, mate: null }; } }, fen, { rating: 500 });
    expect(lance).toBe(lancesLegais(fen)[0]);
    expect(chamou).toBe(false);
  });
});

// --- comportamento em posições de verdade (motor de brinquedo: material em 2 lances) ---
const POSICOES = posicoesDeTeste(10);

interface Medida { perda: number; entregas: number; topo3: number; capturas: number; xeques: number; seguros: number; n: number }
async function medir(perfil: PerfilBot, amostras = 12, semente = 1): Promise<Medida> {
  const rng = rngSemente(semente);
  const motor = motorDeBrinquedo();
  const m: Medida = { perda: 0, entregas: 0, topo3: 0, capturas: 0, xeques: 0, seguros: 0, n: 0 };
  for (const fen of POSICOES) {
    const linhas = linhasCache(fen);
    const melhor = cpDe(linhas[0]);
    for (let i = 0; i < amostras; i++) {
      const uci = (await lanceDoBot(motor, fen, perfil, rng))!;
      const idx = linhas.findIndex((l) => l.uci === uci);
      expect(idx).toBeGreaterThanOrEqual(0); // legal
      const perda = Math.min(1000, melhor - cpDe(linhas[idx]));
      m.perda += perda; m.n++;
      if (perda >= 300) m.entregas++;
      if (idx < 3) m.topo3++;
      const c = new Chess(fen);
      const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      if (mv.captured) m.capturas++;
      if (c.inCheck()) m.xeques++;
      if (!c.isAttacked(mv.to, c.turn())) m.seguros++;
    }
  }
  m.perda /= m.n;
  return m;
}

describe('comportamento dos bots em posições de jogo', { timeout: 60000 }, () => {
  it('Liga: força cresce de forma gradual de 100 a 3200 (perda média não volta atrás)', async () => {
    const amostrados = BOTS_LIGA.filter((_, i) => i % 7 === 0 || i === 99);
    const perdas: number[] = [];
    for (const b of amostrados) perdas.push((await medir(perfilDaPersonalidade(b), 8)).perda);
    for (let i = 1; i < perdas.length; i++) expect(perdas[i]).toBeLessThanOrEqual(perdas[i - 1] + 25); // ruído de amostra
    expect(perdas[0]).toBeGreaterThan(perdas[Math.floor(perdas.length / 2)] * 1.5);
    expect(perdas[perdas.length - 1]).toBeLessThan(5);
    // sentimento de progressão: o primeiro terço é claramente pior que o último
    const terco = Math.floor(perdas.length / 3);
    const media = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(media(perdas.slice(0, terco))).toBeGreaterThan(media(perdas.slice(-terco)) * 3);
  });

  it('todas as personalidades e todos os bots da Liga jogam só lances legais', async () => {
    const motor = motorDeBrinquedo();
    const rng = rngSemente(77);
    for (const b of [...PERSONALIDADES, ...BOTS_LIGA]) {
      for (const fen of POSICOES.slice(0, 3)) {
        const uci = await lanceDoBot(motor, fen, perfilDaPersonalidade(b), rng);
        expect(lancesLegais(fen)).toContain(uci);
      }
    }
  });

  it('os 6 personagens: Pipo erra de verdade mas não ao acaso; Vera é a mais precisa; a perda desce com o rating', async () => {
    const m: Record<string, Medida> = {};
    for (const p of PERSONALIDADES) m[p.id] = await medir(perfilDaPersonalidade(p), 16, 3);
    // Pipo: iniciante que larga peças...
    expect(m.pipo.entregas / m.pipo.n).toBeGreaterThan(0.04);
    // ... mas escolhe um dos 3 melhores lances a maior parte do tempo (não é aleatório)
    expect(m.pipo.topo3 / m.pipo.n).toBeGreaterThan(0.45);
    expect(m.pipo.perda).toBeGreaterThan(m.dora.perda);
    expect(m.vera.perda).toBeLessThan(m.lia.perda + 1);
    expect(m.vera.entregas).toBe(0);
    expect(m.nico.entregas).toBe(0);
    expect(m.lia.entregas).toBe(0);
    // com o rating subindo a perda média nunca volta a subir (com folga pelo estilo de cada um)
    const ordem = PERSONALIDADES.map((p) => m[p.id].perda);
    for (let i = 1; i < ordem.length; i++) expect(ordem[i]).toBeLessThanOrEqual(ordem[i - 1] + 20);
    expect(ordem[0]).toBeGreaterThan(ordem[5] * 3);
  });

  it('estilos distintos: Rex vai no xeque/captura, Dora no lance seguro; Dora deixa mais peças seguras que Rex e Pipo', async () => {
    // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6: avaliações parecidas, mas só um lance é captura com xeque
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const linhas: LinhaForca[] = [{ uci: 'g1f3', scoreCp: 40, mate: null }, { uci: 'b1c3', scoreCp: 38, mate: null }, { uci: 'd2d3', scoreCp: 35, mate: null }, { uci: 'h5f7', scoreCp: 25, mate: null }];
    const taxa = (id: string) => {
      const p = PERSONALIDADES.find((x) => x.id === id)!;
      const f = { ...forcaDoPerfil(p.rating, perfilDaPersonalidade(p).ajustes), acaso: 0, distracao: 0 };
      const rng = rngSemente(4); let k = 0;
      for (let i = 0; i < 1000; i++) if (escolherPorForca(fen, linhas, lancesLegais(fen), f, p.pesos, rng) === 'h5f7') k++;
      return k / 1000;
    };
    expect(taxa('rex')).toBeGreaterThan(0.8);
    expect(taxa('dora')).toBeLessThan(0.1);
    expect(taxa('vera')).toBeLessThan(0.1); // a precisa fica com os melhores lances

    const dora = await medir(perfilDaPersonalidade(PERSONALIDADES[1]), 30, 5);
    const rex = await medir(perfilDaPersonalidade(PERSONALIDADES[2]), 30, 5);
    const pipo = await medir(perfilDaPersonalidade(PERSONALIDADES[0]), 30, 5);
    expect(dora.seguros / dora.n).toBeGreaterThan(rex.seguros / rex.n);
    expect(pipo.seguros / pipo.n).toBeLessThan(dora.seguros / dora.n);
  });

  it('Stockfish: os 8 níveis são progressivamente mais fortes (perfil do motor e perda média)', async () => {
    let ant: Medida | null = null;
    let antLv = LEVELS[0];
    for (const lv of LEVELS) {
      const perfil = perfilDoNivel(lv.id, STOCKFISH_RATING[lv.id]);
      const f = forcaDoPerfil(perfil.rating, perfil.ajustes);
      expect(f).toMatchObject({ depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill });
      const med = await medir(perfil, 10, 8);
      if (ant) {
        expect(med.perda).toBeLessThanOrEqual(ant.perda + 20);
        expect(lv.depth).toBeGreaterThanOrEqual(antLv.depth);
        expect(lv.skill).toBeGreaterThan(antLv.skill);
        expect(STOCKFISH_RATING[lv.id]).toBeGreaterThan(STOCKFISH_RATING[antLv.id]);
      }
      ant = med; antLv = lv;
    }
    // o nível 1 erra de verdade; o 8 não
    const n1 = await medir(perfilDoNivel(1, STOCKFISH_RATING[1]), 10, 8);
    const n8 = await medir(perfilDoNivel(8, STOCKFISH_RATING[8]), 10, 8);
    expect(n1.perda).toBeGreaterThan(40);
    expect(n8.perda).toBe(0);
  });
});
