/** Cliente da API pública do chess.com (sem login). Só jogos TERMINADOS. */

export const API_BASE = 'https://api.chess.com/pub';

export type Color = 'white' | 'black';

export interface PlayerSide {
  username: string;
  rating: number;
  result: string;
}

export interface FinishedGame {
  url: string;
  pgn: string;
  fen: string;
  timeClass: string;
  white: PlayerSide;
  black: PlayerSide;
  endTime: number;
  /** Cor do usuário consultado; null se não for possível determinar. */
  userColor: Color | null;
}

export type ChessComErrorCode =
  | 'invalid_username'
  | 'invalid_url'
  | 'not_found'
  | 'rate_limited'
  | 'timeout'
  | 'network'
  | 'http'
  | 'bad_json';

export class ChessComError extends Error {
  constructor(public code: ChessComErrorCode, message: string, public status?: number) {
    super(message);
    this.name = 'ChessComError';
  }
}

export interface ApiOptions {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  /** Tentativas extras após 429 (padrão 2). */
  maxRetries?: number;
  /** Injetável nos testes. */
  sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_TIMEOUT = 10_000;
const MAX_RETRY_WAIT_MS = 60_000;
const USERNAME_RE = /^[A-Za-z0-9_-]{3,25}$/;

/** Resultados que indicam partida terminada. Qualquer outro valor é tratado como não terminada. */
export const FINISHED_RESULTS: ReadonlySet<string> = new Set([
  'win', 'checkmated', 'agreed', 'repetition', 'timeout', 'resigned', 'stalemate',
  'lose', 'insufficient', '50move', 'abandoned', 'timevsinsufficient',
  'kingofthehill', 'threecheck', 'bughousepartnerlose',
]);

export function isValidUsername(u: unknown): u is string {
  return typeof u === 'string' && USERNAME_RE.test(u);
}

function requireUsername(u: string): string {
  if (!isValidUsername(u)) throw new ChessComError('invalid_username', 'Nome de usuário inválido.');
  return u.toLowerCase();
}

const ARCHIVE_RE = /^https:\/\/api\.chess\.com\/pub\/player\/([A-Za-z0-9_-]{3,25})\/games\/(\d{4})\/(0[1-9]|1[0-2])$/;

// Uma requisição por vez (fila global).
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function retryAfterMs(res: Response): number {
  const raw = res.headers.get('Retry-After');
  const s = raw === null ? NaN : Number(raw);
  const ms = Number.isFinite(s) && s >= 0 ? s * 1000 : 2000;
  return Math.min(ms, MAX_RETRY_WAIT_MS);
}

async function requestJson(url: string, opts: ApiOptions): Promise<unknown> {
  const doFetch = opts.fetchFn ?? fetch;
  const sleep = opts.sleep ?? realSleep;
  const maxRetries = opts.maxRetries ?? 2;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT;

  return serial(async () => {
    for (let attempt = 0; ; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      let res: Response;
      try {
        res = await doFetch(url, {
          signal: ctrl.signal,
          headers: { Accept: 'application/json' },
          credentials: 'omit',
          redirect: 'error',
        });
      } catch (e) {
        if (ctrl.signal.aborted) throw new ChessComError('timeout', 'Tempo esgotado ao falar com o chess.com.');
        throw new ChessComError('network', `Falha de rede: ${(e as Error)?.message ?? 'desconhecida'}`);
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 404) throw new ChessComError('not_found', 'Não encontrado no chess.com.', 404);
      if (res.status === 429) {
        if (attempt >= maxRetries) throw new ChessComError('rate_limited', 'Muitas requisições. Tente depois.', 429);
        await sleep(retryAfterMs(res));
        continue;
      }
      if (!res.ok) throw new ChessComError('http', `Erro HTTP ${res.status}.`, res.status);
      try {
        return await res.json();
      } catch {
        throw new ChessComError('bad_json', 'Resposta inválida do chess.com.');
      }
    }
  });
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseSide(v: unknown): PlayerSide | null {
  if (!isObj(v)) return null;
  const { username, rating, result } = v;
  if (typeof username !== 'string' || !isValidUsername(username)) return null;
  if (typeof result !== 'string' || !FINISHED_RESULTS.has(result)) return null;
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 0 || rating > 5000) return null;
  return { username, rating, result };
}

/** Valida um jogo cru. Retorna null se malformado ou NÃO terminado. */
export function parseFinishedGame(raw: unknown, forUser?: string): FinishedGame | null {
  if (!isObj(raw)) return null;
  const { url, pgn, fen, time_class, end_time, rules } = raw;
  if (rules !== undefined && rules !== 'chess') return null;
  if (typeof url !== 'string' || !/^https:\/\/www\.chess\.com\/game\/(live|daily)\/\d+$/.test(url)) return null;
  if (typeof pgn !== 'string' || pgn.length === 0 || pgn.length > 200_000) return null;
  if (typeof fen !== 'string' || fen.length === 0 || fen.length > 100) return null;
  if (typeof time_class !== 'string' || !/^[a-z]{1,20}$/.test(time_class)) return null;
  if (typeof end_time !== 'number' || !Number.isInteger(end_time) || end_time <= 0) return null;
  const white = parseSide(raw.white);
  const black = parseSide(raw.black);
  if (!white || !black) return null;
  let userColor: Color | null = null;
  if (forUser) {
    const u = forUser.toLowerCase();
    if (white.username.toLowerCase() === u) userColor = 'white';
    else if (black.username.toLowerCase() === u) userColor = 'black';
  }
  return { url, pgn, fen, timeClass: time_class, white, black, endTime: end_time, userColor };
}

export async function getArchives(username: string, opts: ApiOptions = {}): Promise<string[]> {
  const u = requireUsername(username);
  const data = await requestJson(`${API_BASE}/player/${u}/games/archives`, opts);
  if (!isObj(data) || !Array.isArray(data.archives)) throw new ChessComError('bad_json', 'Lista de arquivos inválida.');
  return data.archives.filter((a): a is string => typeof a === 'string' && ARCHIVE_RE.test(a));
}

export async function getMonthGames(archiveUrl: string, opts: ApiOptions = {}): Promise<FinishedGame[]> {
  const m = typeof archiveUrl === 'string' ? ARCHIVE_RE.exec(archiveUrl) : null;
  if (!m) throw new ChessComError('invalid_url', 'URL de arquivo inválida.');
  const data = await requestJson(archiveUrl, opts);
  if (!isObj(data) || !Array.isArray(data.games)) throw new ChessComError('bad_json', 'Lista de jogos inválida.');
  const out: FinishedGame[] = [];
  for (const g of data.games) {
    const p = parseFinishedGame(g, m[1]);
    if (p) out.push(p);
  }
  return out;
}

/** Jogos terminados mais recentes (mais novo primeiro). */
export async function getRecentFinishedGames(username: string, limit = 10, opts: ApiOptions = {}): Promise<FinishedGame[]> {
  requireUsername(username);
  const n = Math.max(0, Math.min(Math.floor(Number.isFinite(limit) ? limit : 10), 100));
  if (n === 0) return [];
  const archives = (await getArchives(username, opts)).slice().sort().reverse();
  const out: FinishedGame[] = [];
  for (const a of archives) {
    const games = await getMonthGames(a, opts);
    games.sort((x, y) => y.endTime - x.endTime);
    for (const g of games) {
      out.push(g);
      if (out.length >= n) return out;
    }
  }
  return out;
}
