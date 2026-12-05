// Serviços compartilhados pelas telas. Cada tela usa estas instâncias únicas;
// nenhuma tela cria seu próprio motor, banco ou bot.
import { Engine } from '../chess/engine';
import { IndexedDbStore, MemoryStore, Progress } from '../progress';
import { MaiaBot, maiaModelUrl } from '../bots';
import { loadPuzzles } from '../content/puzzles';

let engine: Engine | null = null;
let engineReady: Promise<Engine> | null = null;

/** Stockfish único do app (Web Worker). */
export function getEngine(): Promise<Engine> {
  if (!engineReady) {
    engine = new Engine(new URL('engine/stockfish-19-lite-single.js', document.baseURI).href);
    const e = engine;
    engineReady = e.init().then(() => e).catch((err) => {
      engineReady = null; // permite tentar de novo
      throw err;
    });
  }
  return engineReady;
}

let progress: Progress | null = null;

/** Dados do aluno no aparelho (IndexedDB; memória se indisponível). */
export function getProgress(): Progress {
  if (!progress) {
    const store = typeof indexedDB !== 'undefined' ? new IndexedDbStore() : new MemoryStore();
    progress = new Progress(store);
  }
  return progress;
}

const bots = new Map<number, Promise<MaiaBot>>();

/** Bot humano (Maia) por faixa; carregado sob demanda. */
export function getMaia(level: 1100 | 1500 | 1900): Promise<MaiaBot> {
  let p = bots.get(level);
  if (!p) {
    p = MaiaBot.load(level, maiaModelUrl(level));
    p.catch(() => bots.delete(level));
    bots.set(level, p);
  }
  return p;
}

/** Puzzles do Lichess (carregados uma vez). */
export function getPuzzles() {
  return loadPuzzles(undefined, new URL('data/puzzles.json', document.baseURI).href);
}
