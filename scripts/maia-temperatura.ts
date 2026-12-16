// Estudo da temperatura do Maia: para cada modelo e temperatura, mede a distribuição real dos lances
// (probabilidade do lance principal, entropia, variedade) e a qualidade (perda vs Stockfish), sem lances ilegais.
// Uso: npx tsx scripts/maia-temperatura.ts [--posicoes 60] [--saida docs/calibracao/maia-temperatura.json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { Engine, type WorkerLike } from '../src/chess/engine';
import { MaiaBot, type MaiaLevel } from '../src/bots/maia';
import { ABERTURAS } from '../src/bots/calibracao/torneio';
import { rngSemente } from '../src/bots/calibracao/semente';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const val = (k: string, d: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const N = Number(val('posicoes', '60'));
const TEMPS = [0.1, 0.2, 0.35, 0.5, 0.75, 1.0];

const motor = new Engine('node', (): WorkerLike => {
  const e = require('stockfish')('lite-single');
  const w: WorkerLike = { onmessage: null, postMessage: (m) => e.processCommand(m), terminate: () => e.terminate?.() };
  e.listener = (l: string) => w.onmessage?.({ data: l });
  return w;
});

async function maia(level: MaiaLevel) {
  const ort = await import('onnxruntime-node');
  const s = await ort.InferenceSession.create(new URL(`../public/models/maia-${level}.onnx`, import.meta.url).pathname);
  return MaiaBot.fromRunner(level, async (planes) => (await s.run({ '/input/planes': new ort.Tensor('float32', planes, [1, 112, 8, 8]) }))['/output/policy'].data as Float32Array);
}

const cp = (l: { scoreCp: number | null; mate: number | null }) => (l.mate !== null ? (l.mate > 0 ? 3000 : -3000) : l.scoreCp ?? 0);

async function main() {
  await motor.init();
  const out: Record<string, unknown> = {};
  for (const level of [1100, 1500, 1900] as MaiaLevel[]) {
    const bot = await maia(level);
    // posições: partidas do próprio Maia (temp 0.5) a partir das 12 aberturas, amostrando entre os lances 8 e 40
    const rng = rngSemente(level);
    const posicoes: string[][] = [];
    for (let k = 0; posicoes.length < N; k++) {
      const c = new Chess();
      const hist = [c.fen()];
      for (const san of ABERTURAS[k % ABERTURAS.length].san) { c.move(san); hist.push(c.fen()); }
      const alvo = 8 + Math.floor(rng() * 32);
      while (!c.isGameOver() && hist.length < alvo) {
        const m = await bot.pickMove(hist, { temperature: 0.5, random: rng });
        c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); hist.push(c.fen());
      }
      if (!c.isGameOver()) posicoes.push([...hist]);
    }
    const linhas: Record<string, unknown>[] = [];
    // referência: análise multiPv de cada posição, uma vez
    const refs = [];
    for (const h of posicoes) refs.push(await motor.analyze(h[h.length - 1], { depth: 10, multiPv: 40 }));
    for (const t of TEMPS) {
      let top1 = 0, ent = 0, ilegais = 0, fugiu = 0, perda = 0, graves = 0, n = 0, soma = 0, amostras = 0;
      const rs = rngSemente(1000 + level);
      for (let i = 0; i < posicoes.length; i++) {
        const h = posicoes[i];
        const legais = new Set(new Chess(h[h.length - 1]).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? '')));
        const r = await bot.pickMove(h, { temperature: t, random: rs });
        soma += r.probs.reduce((a, b) => a + b.p, 0);
        if (Math.abs(soma / (i + 1) - 1) > 1e-6) ilegais += 1000;
        if (!legais.has(r.uci) || r.probs.some((p) => !legais.has(p.uci))) ilegais++;
        top1 += r.probs[0].p;
        ent += -r.probs.reduce((a, b) => a + (b.p > 0 ? b.p * Math.log2(b.p) : 0), 0);
        if (r.uci !== r.probs[0].uci) fugiu++;
        // perda esperada e do lance sorteado (só lances dentro das 40 linhas da referência)
        const linhasRef = refs[i].lines ?? [];
        const melhor = linhasRef.length ? cp(linhasRef[0]) : 0;
        const pior = linhasRef.length ? Math.min(...linhasRef.map(cp)) : 0;
        const perdaDe = (u: string) => { const l = linhasRef.find((x) => x.uci === u); return Math.max(0, melhor - (l ? cp(l) : pior - 100)); };
        const pe = r.probs.reduce((a, b) => a + b.p * Math.min(perdaDe(b.uci), 1000), 0);
        perda += pe;
        const pl = Math.min(perdaDe(r.uci), 1000); if (pl >= 300) graves++;
        n++; amostras++;
      }
      linhas.push({ temperatura: t, posicoes: n, probTopMedia: +(top1 / n).toFixed(3), entropiaBits: +(ent / n).toFixed(2), sorteouOutroQueOTopo: +(fugiu / n).toFixed(3), perdaEsperadaCp: +(perda / n).toFixed(1), graves300: +(graves / n).toFixed(3), ilegais });
    }
    out[`maia${level}`] = linhas;
    console.log(`maia ${level}`); console.table(linhas);
  }
  writeFileSync(val('saida', 'docs/calibracao/maia-temperatura.json'), JSON.stringify({ posicoes: N, temperaturas: TEMPS, resultados: out }, null, 2));
  motor.destroy();
}
void main();
