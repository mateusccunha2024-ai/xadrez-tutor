// Serviços compartilhados pelas telas. Cada tela usa estas instâncias únicas;
// nenhuma tela cria seu próprio motor, banco ou bot.
import { Engine } from '../chess/engine';
import { FairPlayError, partidaOnlineAtiva } from '../online/fairplay';
import { IndexedDbStore, MemoryStore, Progress } from '../progress';
import { MaiaBot, maiaModelUrl } from '../bots';
import { clearPuzzleCache, loadPuzzles, type Puzzle } from '../content/puzzles';
import { cachedPuzzlesUrl, dropCachedPuzzles } from '../platform/update';

let engine: Engine | null = null;
let engineReady: Promise<Engine> | null = null;

/** Stockfish único do app (Web Worker). */
export function getEngine(): Promise<Engine> {
  if (partidaOnlineAtiva()) return Promise.reject(new FairPlayError()); // fair play: sem motor em partida online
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
  if (partidaOnlineAtiva()) return Promise.reject(new FairPlayError());
  let p = bots.get(level);
  if (!p) {
    p = MaiaBot.load(level, maiaModelUrl(level));
    p.catch(() => bots.delete(level));
    bots.set(level, p);
  }
  return p;
}

let puzzles: Promise<Puzzle[]> | null = null;

/** Puzzles do Lichess (carregados uma vez). Usa os baixados pela atualização, se houver; senão os do APK. */
export function getPuzzles(): Promise<Puzzle[]> {
  if (!puzzles) {
    const bundled = new URL('data/puzzles.json', document.baseURI).href;
    const mine: Promise<Puzzle[]> = (async () => {
      const cached = await cachedPuzzlesUrl();
      if (cached) {
        try { return await loadPuzzles(undefined, cached); } catch { void dropCachedPuzzles(globalThis.localStorage); /* arquivo ruim: usa o do APK */ } finally { URL.revokeObjectURL(cached); }
      }
      return loadPuzzles(undefined, bundled);
    })();
    puzzles = mine;
    mine.catch(() => { if (puzzles === mine) puzzles = null; });
  }
  return puzzles;
}

/** Chamado quando a atualização baixou puzzles novos. */
export function resetPuzzles(): void {
  puzzles = null;
  clearPuzzleCache();
}
