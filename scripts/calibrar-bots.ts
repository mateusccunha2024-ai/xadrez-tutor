// Calibração dos bots por partidas reais entre eles (Stockfish.js de verdade + modelos Maia).
// Uso:
//   npx tsx scripts/calibrar-bots.ts --jogos 4 --vizinhos 3 --semente 2026 --saida /tmp/a.json [--fatia 0/3]
//   npx tsx scripts/calibrar-bots.ts --juntar /tmp/a.json /tmp/b.json --relatorio docs/calibracao/relatorio.md --resultados docs/calibracao/resultados.json
// Opções: --so liga-001,pipo,sf3 (só esses) · --ref 10 (profundidade da referência) · --maxplies 160 · --liga-passo 5
// Os modelos Maia vêm de `node scripts/fetch-maia.mjs`. Sem eles os Maia ficam de fora (avisa).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Engine, type WorkerLike } from '../src/chess/engine';
import { LEVELS } from '../src/chess/levels';
import { BOTS_LIGA } from '../src/bots/liga';
import { PERSONALIDADES } from '../src/bots/personalities';
import { lanceDoBot, perfilDaPersonalidade, perfilDoNivel, type MotorBot } from '../src/bots/forca';
import { MaiaBot, type MaiaLevel } from '../src/bots/maia';
import { STOCKFISH_RATING, MAIA_RATINGS } from '../src/screens/play/state';
import type { Avaliador, Competidor, ResultadoPartida } from '../src/bots/calibracao/partida';
import { agregar, executarPlano, fatia, planejar } from '../src/bots/calibracao/torneio';
import { gerarRelatorio } from '../src/bots/calibracao/relatorio';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const val = (k: string, d?: string): string | undefined => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const num = (k: string, d: number): number => Number(val(k, String(d)));

function motorNode(): Engine {
  const fabrica = (): WorkerLike => {
    const e = require('stockfish')('lite-single'); // o mesmo motor do app (stockfish-19-lite-single)
    const w: WorkerLike = { onmessage: null, postMessage: (m) => e.processCommand(m), terminate: () => e.terminate?.() };
    e.listener = (l: string) => w.onmessage?.({ data: l });
    return w;
  };
  return new Engine('node', fabrica);
}

async function maiaNode(level: MaiaLevel): Promise<MaiaBot | null> {
  try {
    const ort = await import('onnxruntime-node');
    const s = await ort.InferenceSession.create(new URL(`../public/models/maia-${level}.onnx`, import.meta.url).pathname);
    return MaiaBot.fromRunner(level, async (planes) => {
      const out = await s.run({ '/input/planes': new ort.Tensor('float32', planes, [1, 112, 8, 8]) });
      return out['/output/policy'].data as Float32Array;
    });
  } catch { return null; }
}

/** Faixas de força (pelo rating anunciado) para a calibração estatística; todos contra todos dentro da faixa. */
const FAIXAS_CAL: string[][] = [
  ['liga-001', 'liga-005', 'sf1', 'liga-010', 'liga-015', 'pipo', 'sf2', 'liga-020'],
  ['liga-025', 'sf3', 'dora', 'liga-030', 'maia1100', 'liga-035', 'sf4', 'rex'],
  ['liga-040', 'liga-045', 'lia', 'maia1500', 'sf5', 'liga-050', 'nico', 'liga-055', 'sf6', 'maia1900', 'vera'],
  ['liga-060', 'liga-065', 'liga-070', 'sf7', 'liga-075', 'liga-080'],
  ['liga-085', 'liga-090', 'liga-095', 'liga-100', 'sf8'],
];

async function main() {
  const juntar = args.indexOf('--juntar');
  if (juntar >= 0) return juntarEGerar(juntar);

  const jogosPorPar = num('jogos', 4);
  const vizinhos = num('vizinhos', 3);
  const semente = num('semente', 2026);
  const profRef = num('ref', 10);
  const maxPlies = num('maxplies', 160);
  const passoLiga = num('liga-passo', 5);
  const [fi, fn] = (val('fatia', '0/1') as string).split('/').map(Number);
  const so = val('so')?.split(',');

  const motor = motorNode(); await motor.init();
  const refMotor = motor; // um motor só (o módulo do Stockfish.js não admite dois na mesma thread); as análises são sequenciais
  const ref: Avaliador = { avaliar: async (fen) => { const r = await refMotor.analyze(fen, { depth: profRef, skill: 20 }); return r.mate !== null ? (r.mate > 0 ? 3000 : -3000) : r.scoreCp ?? 0; } };
  const rngBot: MotorBot = motor;

  const comp: Competidor[] = [];
  const bot = (id: string, nome: string, anunciado: number, perfil: Parameters<typeof lanceDoBot>[2]): Competidor => ({ id, nome, anunciado, escolher: (c, rng) => lanceDoBot(rngBot, c.fen, perfil, rng) });
  for (const p of PERSONALIDADES) comp.push(bot(p.id, p.nome, p.rating, perfilDaPersonalidade(p)));
  BOTS_LIGA.forEach((b, i) => { if (i === 0 || (i + 1) % passoLiga === 0) comp.push(bot(b.id, `${b.nome} (Liga ${i + 1})`, b.rating, perfilDaPersonalidade(b))); });
  for (const lv of LEVELS) comp.push(bot(`sf${lv.id}`, `Stockfish ${lv.id}`, STOCKFISH_RATING[lv.id], perfilDoNivel(lv.id, STOCKFISH_RATING[lv.id])));
  for (const r of MAIA_RATINGS) {
    const m = await maiaNode(r);
    if (!m) { console.error(`aviso: modelo Maia ${r} indisponível, fora do torneio`); continue; }
    comp.push({ id: `maia${r}`, nome: `Maia ${r}`, anunciado: r, escolher: async (c, rng) => (await m.pickMove(c.historico, { random: rng })).uci });
  }
  const faixa = val('faixa');
  const ids = so ?? (faixa ? FAIXAS_CAL[Number(faixa) - 1] : undefined);
  // --perfis pd4,pd8,...: escada de profundidade (Stockfish single-PV, skill 20) para desenhar a curva dos bots fortes
  for (const t of (val('perfis', '') as string).split(',').filter(Boolean)) {
    const d = Number(t.replace(/^pd/, ''));
    comp.push(bot(t, `Profundidade ${d}`, 1500 + d * 60, { rating: 3200, ajustes: { depth: d, skill: 20, movetimeMs: 3000 } }));
  }
  const jogam = ids ? comp.filter((c) => ids.includes(c.id)) : comp;
  // --cruzado A,B,C:D,E,F  →  só os pares entre os dois grupos (liga uma faixa à seguinte na mesma escala)
  const cruzado = val('cruzado')?.split(':').map((g) => g.split(','));
  let todos = planejar(jogam, { vizinhos, jogosPorPar, semente });
  if (cruzado && cruzado.length === 2) todos = todos.filter((p) => (cruzado[0].includes(p.a) && cruzado[1].includes(p.b)) || (cruzado[1].includes(p.a) && cruzado[0].includes(p.b)));
  const plano = fatia(todos, fi, fn);
  console.error(`${jogam.length} competidores, ${plano.length} partidas nesta fatia (${fi}/${fn})`);
  const t0 = Date.now();
  const saida = val('saida', '/tmp/calibracao.json')!;
  mkdirSync(dirname(saida), { recursive: true });
  const gravar = (ps: ResultadoPartida[]) => writeFileSync(saida, JSON.stringify({ meta: { semente, jogosPorPar, vizinhos, profRef, maxPlies }, competidores: jogam.map(({ id, nome, anunciado }) => ({ id, nome, anunciado })), partidas: ps }));
  const acumuladas: ResultadoPartida[] = [];
  const partidas = await executarPlano(plano, jogam, ref, (f, t, r) => { acumuladas.push(r); if (f % 3 === 0) gravar(acumuladas); if (f % 5 === 0 || f === t) console.error(`  ${f}/${t}  ${((Date.now() - t0) / 60000).toFixed(1)} min  último: ${r.brancas} x ${r.pretas} = ${r.pontosBrancas} (${r.motivo}, ${r.plies})`); }, maxPlies);
  gravar(partidas);
  console.error(`gravado ${saida}`);
  motor.destroy();
  process.exit(0);
}

function juntarEGerar(i0: number) {
  const fim = args.findIndex((a, i) => i > i0 && a.startsWith('--'));
  const arquivos = args.slice(i0 + 1, fim < 0 ? undefined : fim);
  const dados = arquivos.map((f) => JSON.parse(readFileSync(f, 'utf8')) as { meta: { semente: number; jogosPorPar: number; vizinhos: number; profRef: number; maxPlies: number }; competidores: { id: string; nome: string; anunciado: number }[]; partidas: ResultadoPartida[] });
  const excluir = (val('excluir', '') as string).split(',').filter(Boolean);
  const so = (val('so', '') as string).split(',').filter(Boolean);
  const mantem = (id: string) => !excluir.some((x) => id.startsWith(x)) && (so.length === 0 || so.includes(id));
  const vistos = new Map<string, { id: string; nome: string; anunciado: number }>();
  for (const d of dados) for (const c of d.competidores) vistos.set(c.id, c);
  const competidores = [...vistos.values()].filter((c) => mantem(c.id));
  const partidas = dados.flatMap((d) => d.partidas).filter((p) => mantem(p.brancas) && mantem(p.pretas));
  const ag = agregar(partidas, competidores);
  const meta = dados[0].meta;
  const md = gerarRelatorio({ titulo: val('titulo', 'Calibração dos bots')!, data: new Date().toISOString().slice(0, 10), semente: meta.semente, jogosPorPar: meta.jogosPorPar, vizinhos: meta.vizinhos, profundidadeRef: meta.profRef, motor: 'Stockfish 19 lite (single-thread, WASM em Node)', observacoes: (val('obs', '') as string).split('||').filter(Boolean) }, ag);
  const rel = val('relatorio');
  if (rel) { mkdirSync(dirname(rel), { recursive: true }); writeFileSync(rel, md); console.error(`relatório em ${rel}`); } else console.log(md);
  const res = val('resultados');
  if (res) { mkdirSync(dirname(res), { recursive: true }); writeFileSync(res, JSON.stringify({ meta, agregado: { ...ag, bots: ag.bots }, partidas: partidas.map(({ w, b, ...p }) => ({ ...p, w: { ...w, perdas: undefined }, b: { ...b, perdas: undefined } })) })); console.error(`dados em ${res}`); }
}

void main();
