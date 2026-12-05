import { parseBestMove, parseInfo } from './uci';

export interface WorkerLike {
  postMessage(msg: string): void;
  terminate(): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  onerror?: ((e: unknown) => void) | null;
}

export type WorkerFactory = (url: string) => WorkerLike;

export interface AnalyzeOptions {
  depth?: number;
  movetimeMs?: number;
  skill?: number;
}

export interface AnalysisResult {
  bestMove: string | null;
  /** Do ponto de vista de quem joga na FEN. */
  scoreCp: number | null;
  mate: number | null;
  pv: string[];
}

interface Job {
  fen: string;
  opts: AnalyzeOptions;
  resolve: (r: AnalysisResult) => void;
  reject: (e: unknown) => void;
}

const defaultFactory: WorkerFactory = (url) => new Worker(url) as unknown as WorkerLike;

/**
 * Embrulha o Stockfish em Web Worker (UCI).
 * Política de concorrência: uma análise por vez, encadeada. Se analyze() for chamada
 * com outra em andamento, envia `stop`; a anterior resolve com o resultado parcial
 * (o bestmove que o motor devolve ao parar) e a nova começa em seguida.
 */
const INIT_TIMEOUT_MS = 20000;
const DEFAULT_SKILL = 20;

export class Engine {
  private worker: WorkerLike | null = null;
  private readonly factory: WorkerFactory;
  private current: Job | null = null;
  private queue: Job[] = [];
  private last: Omit<AnalysisResult, 'bestMove'> = { scoreCp: null, mate: null, pv: [] };
  private skill: number | null = null;
  private readyWaiters: Array<{ token: string; resolve: () => void; reject: (e: unknown) => void }> = [];
  private destroyed = false;

  constructor(private readonly workerUrl: string, factory: WorkerFactory = defaultFactory) {
    this.factory = factory;
  }

  async init(): Promise<void> {
    if (this.destroyed) throw new Error('Engine destruído');
    if (!this.worker) {
      this.worker = this.factory(this.workerUrl);
      this.worker.onmessage = (e) => this.onLine(e.data);
      this.worker.onerror = () => this.fail(new Error('Falha no motor de xadrez'));
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Motor demorou demais para iniciar')), INIT_TIMEOUT_MS);
    });
    try {
      await Promise.race([
        (async () => {
          await this.waitFor('uci', 'uciok');
          await this.waitFor('isready', 'readyok');
        })(),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  analyze(fen: string, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
    if (this.destroyed || !this.worker) return Promise.reject(new Error('Engine não iniciado'));
    return new Promise<AnalysisResult>((resolve, reject) => {
      this.queue.push({ fen, opts, resolve, reject });
      if (this.current) this.worker!.postMessage('stop');
      else this.startNext();
    });
  }

  destroy(): void {
    this.fail(new Error('Engine destruído'));
  }

  /** Rejeita tudo que está pendente e desliga o worker (erro ou destroy). */
  private fail(err: Error): void {
    this.destroyed = true;
    this.current?.reject(err);
    this.queue.forEach((j) => j.reject(err));
    this.readyWaiters.forEach((w) => w.reject(err));
    this.current = null;
    this.queue = [];
    this.readyWaiters = [];
    this.worker?.terminate();
    this.worker = null;
  }

  private waitFor(cmd: string, token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.readyWaiters.push({ token, resolve, reject });
      this.worker!.postMessage(cmd);
    });
  }

  private startNext(): void {
    const job = this.queue.shift();
    if (!job || !this.worker) return;
    this.current = job;
    this.last = { scoreCp: null, mate: null, pv: [] };
    const { fen, opts } = job;
    const skill = opts.skill ?? DEFAULT_SKILL; // sem skill informado = força máxima (não herda a análise anterior)
    if (skill !== this.skill) {
      this.skill = skill;
      this.worker.postMessage(`setoption name Skill Level value ${skill}`);
    }
    this.worker.postMessage(`position fen ${fen}`);
    const parts = ['go'];
    if (opts.depth !== undefined) parts.push('depth', String(opts.depth));
    if (opts.movetimeMs !== undefined) parts.push('movetime', String(opts.movetimeMs));
    if (parts.length === 1) parts.push('depth', '12');
    this.worker.postMessage(parts.join(' '));
  }

  private onLine(data: unknown): void {
    const line = typeof data === 'string' ? data : String((data as { data?: unknown })?.data ?? '');
    if (!line) return;
    const w = this.readyWaiters[0];
    if (w && line.trim() === w.token) {
      this.readyWaiters.shift();
      w.resolve();
      return;
    }
    if (line.startsWith('info')) {
      const info = parseInfo(line);
      if (info && this.current) {
        this.last = { scoreCp: info.scoreCp, mate: info.mate, pv: info.pv };
      }
      return;
    }
    if (line.startsWith('bestmove')) {
      const bm = parseBestMove(line);
      const job = this.current;
      this.current = null;
      if (job && bm) job.resolve({ bestMove: bm.bestMove, ...this.last });
      this.startNext();
    }
  }
}
