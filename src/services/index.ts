// Serviços compartilhados pelas telas. Cada tela usa estas instâncias únicas;
// nenhuma tela cria seu próprio motor, banco ou bot.
import { Engine } from '../chess/engine';
import { FairPlayError, partidaOnlineAtiva } from '../online/fairplay';
import { IndexedDbStore, MemoryStore, Progress, type KeyValueStore } from '../progress';
import { MaiaBot, maiaModelUrl } from '../bots';
import { clearPuzzleCache, loadPuzzles, type Puzzle } from '../content/puzzles';
import { cachedPuzzlesUrl, dropCachedPuzzles } from '../platform/update';

let engine: Engine | null = null;
let engineReady: Promise<Engine> | null = null;

/** Stockfish único do app (Web Worker). */
/** O WebAssembly do aparelho tem SIMD? (o Stockfish WASM precisa; WebView antigo, ex. Galaxy J6, não tem). */
export function temWasmSimd(): boolean {
  try {
    return typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  } catch { return false; }
}
const MOTOR_WASM = 'engine/stockfish-19-lite-single.js';
/** Stockfish em JavaScript puro: mais lento, mas roda em qualquer aparelho. */
const MOTOR_ASM = 'engine/stockfish-19-asm.js';
let usarAsm = false;

async function iniciarMotor(arquivo: string): Promise<Engine> {
  const e = new Engine(new URL(arquivo, document.baseURI).href);
  engine = e;
  await e.init();
  return e;
}

export function getEngine(): Promise<Engine> {
  if (partidaOnlineAtiva()) return Promise.reject(new FairPlayError()); // fair play: sem motor em partida online
  if (engineReady && engine && !engine.vivo) engineReady = null; // o worker caiu: cria outro
  if (!engineReady) {
    if (!usarAsm && !temWasmSimd()) usarAsm = true;
    engineReady = iniciarMotor(usarAsm ? MOTOR_ASM : MOTOR_WASM)
      .catch(async (err) => {
        if (usarAsm) throw err;
        engine?.destroy();
        usarAsm = true; // WASM não iniciou neste aparelho: tenta o motor em JavaScript
        return iniciarMotor(MOTOR_ASM);
      })
      .catch((err) => {
        engineReady = null; // permite tentar de novo
        throw err;
      });
  }
  return engineReady;
}

let progress: Progress | null = null;

/** Cada gravação no IndexedDB avisa o salvamento automático (partida salva = marco: sobe logo). */
function avisarMudancas(store: KeyValueStore): KeyValueStore {
  const avisar = (c: string) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('xt:idb', { detail: { marco: c === 'games' } })); };
  return {
    get: (c, k) => store.get(c, k),
    entries: (c) => store.entries(c),
    put: async (c, k, v) => { await store.put(c, k, v); avisar(c); },
    delete: async (c, k) => { await store.delete(c, k); avisar(c); },
    clear: async (c) => { await store.clear(c); avisar(c); },
  };
}

/** Dados do aluno no aparelho (IndexedDB; memória se indisponível). */
export function getProgress(): Progress {
  if (!progress) {
    const store = typeof indexedDB !== 'undefined' ? new IndexedDbStore() : new MemoryStore();
    progress = new Progress(avisarMudancas(store));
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
