// Bot "humano" baseado no Maia-1 (GPL-3, CSSLab; McIlroy-Young et al., KDD 2020) em ONNX.
import { Chess } from 'chess.js';
import { encodePlanes, PLANES } from './lc0encode';
import { POLICY_SIZE, uciToIndex } from './policymap';

export type MaiaLevel = 1100 | 1500 | 1900;

/** Executa a rede: 112x8x8 floats -> logits de política (1858). Injetável para testes. */
export type MaiaRunner = (planes: Float32Array) => Promise<Float32Array>;

export interface MaiaPick {
  uci: string;
  probs: Array<{ uci: string; p: number }>;
}

export const DEFAULT_TEMPERATURE = 0.2;
export const INPUT_NAME = '/input/planes';
export const POLICY_OUTPUT = '/output/policy';

export class MaiaBot {
  private constructor(readonly level: MaiaLevel, private readonly run: MaiaRunner) {}

  /** Carrega o modelo no navegador com onnxruntime-web (wasm, 1 thread, sem SharedArrayBuffer). */
  static async load(level: MaiaLevel, modelUrl: string, wasmPaths?: string): Promise<MaiaBot> {
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    if (wasmPaths) ort.env.wasm.wasmPaths = wasmPaths;
    const session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'] });
    const runner: MaiaRunner = async (planes) => {
      const out = await session.run({ [INPUT_NAME]: new ort.Tensor('float32', planes, [1, PLANES, 8, 8]) });
      return out[POLICY_OUTPUT].data as Float32Array;
    };
    return new MaiaBot(level, runner);
  }

  /** Cria o bot com uma sessão/executor já pronto (testes, onnxruntime-node etc.). */
  static fromRunner(level: MaiaLevel, runner: MaiaRunner): MaiaBot {
    return new MaiaBot(level, runner);
  }

  /**
   * history: FENs em ordem cronológica (a última é a posição atual; usa até as 8 últimas).
   * Escolhe entre os lances legais por amostragem da política com softmax(logit / temperatura).
   */
  async pickMove(
    history: string[],
    opts: { temperature?: number; random?: () => number } = {},
  ): Promise<MaiaPick> {
    const temp = Math.max(opts.temperature ?? DEFAULT_TEMPERATURE, 1e-3);
    const rnd = opts.random ?? Math.random;
    const fen = history[history.length - 1];
    const chess = new Chess(fen);
    const black = chess.turn() === 'b';
    const legal = chess.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
    if (legal.length === 0) throw new Error('Sem lances legais');

    const logits = await this.run(encodePlanes(history));
    if (logits.length !== POLICY_SIZE) throw new Error(`Política com ${logits.length} saídas`);

    const scored = legal.map((uci) => {
      const i = uciToIndex(uci, black);
      return { uci, l: i >= 0 ? logits[i] : -Infinity };
    });
    const max = Math.max(...scored.map((s) => s.l));
    const exps = scored.map((s) => Math.exp((s.l - max) / temp));
    const sum = exps.reduce((a, b) => a + b, 0);
    const probs = scored
      .map((s, i) => ({ uci: s.uci, p: exps[i] / sum }))
      .sort((a, b) => b.p - a.p);

    let r = rnd(), pick = probs[probs.length - 1].uci;
    for (const pr of probs) {
      if ((r -= pr.p) <= 0) { pick = pr.uci; break; }
    }
    return { uci: pick, probs };
  }
}
