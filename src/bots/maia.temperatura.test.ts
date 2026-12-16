import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { Chess } from 'chess.js';
import { DEFAULT_TEMPERATURE, MaiaBot, TEMPERATURA_PADRAO, type MaiaLevel } from './maia';
import { POLICY_SIZE, uciToIndex } from './policymap';
import { rngSemente } from './calibracao/semente';

const START = new Chess().fen();
const legaisDe = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));

/** Rede sintética: logits decrescentes nos lances legais (o 1º é o preferido), -20 nos demais. */
function botSintetico(level: MaiaLevel, passo = 1.2, fen = START) {
  const legais = legaisDe(fen);
  const pretas = fen.split(' ')[1] === 'b';
  return MaiaBot.fromRunner(level, async () => {
    const l = new Float32Array(POLICY_SIZE).fill(-20);
    legais.forEach((u, i) => { const k = uciToIndex(u, pretas); if (k >= 0) l[k] = -i * passo; });
    return l;
  });
}

async function frequencias(bot: MaiaBot, t: number, n = 3000) {
  const rng = rngSemente(42); const cont = new Map<string, number>();
  for (let i = 0; i < n; i++) { const r = await bot.pickMove([START], { temperature: t, random: rng }); cont.set(r.uci, (cont.get(r.uci) ?? 0) + 1); }
  return cont;
}

describe('temperatura do Maia (rede sintética)', () => {
  it('é a mesma para os três modelos e fica entre variedade e determinismo', () => {
    expect(DEFAULT_TEMPERATURE).toBe(0.5);
    for (const l of [1100, 1500, 1900] as MaiaLevel[]) expect(TEMPERATURA_PADRAO[l]).toBeGreaterThan(0.2);
  });

  it('a temperatura realmente muda a distribuição (entropia e prob. do lance principal)', async () => {
    const bot = await botSintetico(1500);
    const ts = [0.1, 0.5, 1, 2];
    const rs: Awaited<ReturnType<MaiaBot['pickMove']>>[] = [];
    for (const t of ts) rs.push(await bot.pickMove([START], { temperature: t, random: () => 0.5 }));
    const ent = (r: { probs: { p: number }[] }) => -r.probs.reduce((a: number, b: { p: number }) => a + b.p * Math.log2(b.p), 0);
    for (let i = 1; i < rs.length; i++) {
      expect(ent(rs[i])).toBeGreaterThan(ent(rs[i - 1]));
      expect(rs[i].probs[0].p).toBeLessThan(rs[i - 1].probs[0].p);
    }
    for (const r of rs) expect(r.probs.reduce((a, b) => a + b.p, 0)).toBeCloseTo(1, 6);
  });

  it('frequência sorteada acompanha as probabilidades; T baixo ≈ determinístico, T=0.5 varia sem ser aleatório', async () => {
    const bot = await botSintetico(1100);
    const principal = (await bot.pickMove([START], { temperature: 0.5, random: () => 0 })).uci;
    const frio = await frequencias(bot, 0.05);
    expect((frio.get(principal) ?? 0) / 3000).toBeGreaterThan(0.99);
    const padrao = await frequencias(bot, DEFAULT_TEMPERATURE);
    const f = (padrao.get(principal) ?? 0) / 3000;
    expect(f).toBeGreaterThan(0.5); expect(f).toBeLessThan(0.95);
    expect(padrao.size).toBeGreaterThan(2);
    const quente = await frequencias(bot, 2);
    expect(quente.size).toBeGreaterThan(padrao.size - 1);
    expect((quente.get(principal) ?? 0) / 3000).toBeLessThan(f);
  });

  it('nunca devolve lance ilegal, em nenhuma temperatura, inclusive extremas', async () => {
    const posicoes = [START, 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', '7k/7P/5K2/6Q1/8/8/8/8 b - - 0 1', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'];
    for (const fen of posicoes) {
      const bot = await botSintetico(1900, 1.2, fen); const legais = new Set(legaisDe(fen));
      for (const t of [0, -1, 1e-9, 0.1, 0.5, 1, 5, 1e6, NaN]) {
        for (let s = 0; s < 20; s++) {
          const r = await bot.pickMove([fen], { temperature: t, random: rngSemente(s + 1) });
          expect(legais.has(r.uci)).toBe(true);
          expect(r.probs.every((p) => Number.isFinite(p.p) && legais.has(p.uci))).toBe(true);
        }
      }
    }
  });

  it('saída inutilizável da rede: sorteia entre os legais, sem NaN', async () => {
    const bot = MaiaBot.fromRunner(1500, async () => new Float32Array(POLICY_SIZE).fill(-Infinity));
    const r = await bot.pickMove([START], { random: () => 0.3 });
    expect(legaisDe(START)).toContain(r.uci);
    expect(r.probs.every((p) => Number.isFinite(p.p))).toBe(true);
  });

  it('rede com tamanho errado é rejeitada (a interface cai no reserva visível)', async () => {
    const bot = MaiaBot.fromRunner(1500, async () => new Float32Array(10));
    await expect(bot.pickMove([START])).rejects.toThrow();
  });
});

const temModelos = [1100, 1500, 1900].every((l) => existsSync(new URL(`../../public/models/maia-${l}.onnx`, import.meta.url).pathname));
describe.skipIf(!temModelos)('temperatura do Maia (modelos ONNX reais)', () => {
  for (const level of [1100, 1500, 1900] as MaiaLevel[]) {
    it(`Maia ${level}: legal, e a temperatura padrão varia mais que 0,2 sem virar sorteio`, async () => {
      const ort = await import('onnxruntime-node');
      const s = await ort.InferenceSession.create(new URL(`../../public/models/maia-${level}.onnx`, import.meta.url).pathname);
      const bot = MaiaBot.fromRunner(level, async (p) => (await s.run({ '/input/planes': new ort.Tensor('float32', p, [1, 112, 8, 8]) }))['/output/policy'].data as Float32Array);
      const fens = [START, 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5'];
      let topo05 = 0, topo02 = 0;
      for (const fen of fens) {
        const legais = new Set(legaisDe(fen));
        for (const t of [0.2, 0.5, 1]) {
          const r = await bot.pickMove([fen], { temperature: t, random: rngSemente(7) });
          expect(legais.has(r.uci)).toBe(true);
          if (t === 0.5) topo05 += r.probs[0].p; if (t === 0.2) topo02 += r.probs[0].p;
        }
      }
      expect(topo05).toBeLessThan(topo02);       // 0,5 espalha mais que 0,2
      expect(topo05 / fens.length).toBeGreaterThan(0.3); // mas o lance humano principal continua dominante
    }, 60000);
  }
});
