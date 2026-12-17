import { Chess } from 'chess.js';
import type { CoachRequest, Deps, Env } from './types';

/**
 * Fair Play no servidor = FREIO, não prova (o servidor não vê a tela do usuário). Para `chesscom`, confere
 * na API pública que a partida existe, terminou e que a FEN enviada pertence a ela.
 */
export type GameCheck = { ok: true } | { ok: false; status: number; erro: string };

const FINISHED = new Set([
  'win', 'checkmated', 'agreed', 'repetition', 'timeout', 'resigned', 'stalemate', 'lose', 'insufficient',
  '50move', 'abandoned', 'timevsinsufficient', 'kingofthehill', 'threecheck',
]);
const CACHE_TTL_S = 24 * 3600;

// Identidade da posição: peças, vez, direitos de roque e en passant. Contadores de lance não alteram a posição.
const posKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

interface RawGame { url?: unknown; pgn?: unknown; rules?: unknown; white?: { result?: unknown }; black?: { result?: unknown } }

/** Posições (colocação + vez) da partida, ou null se não terminou/ilegível. */
function finishedPositions(g: RawGame): string[] | null {
  if (g.rules !== undefined && g.rules !== 'chess') return null;
  if (typeof g.pgn !== 'string' || g.pgn.length > 200_000) return null;
  if (typeof g.white?.result !== 'string' || typeof g.black?.result !== 'string') return null;
  if (!FINISHED.has(g.white.result) || !FINISHED.has(g.black.result)) return null;
  try {
    const c = new Chess();
    c.loadPgn(g.pgn);
    const result = c.getHeaders().Result;
    if (result !== '1-0' && result !== '0-1' && result !== '1/2-1/2') return null;
    const hist = c.history({ verbose: true });
    if (hist.length === 0) return null;
    return [posKey(hist[0].before), ...hist.map((m) => posKey(m.after))];
  } catch {
    return null;
  }
}

export async function verifyGameRef(env: Env, deps: Deps, req: CoachRequest): Promise<GameCheck> {
  const ref = req.gameRef;
  if (!ref) return { ok: false, status: 403, erro: 'fair_play_gameref_obrigatorio' };
  if (ref.fonte !== 'chesscom') return { ok: true }; // lichess/local: sem verificação (freio, ver README)

  const cacheKey = `gv:${ref.usuario}:${ref.mes}:${ref.id}`;
  let positions: string[] | null = null;
  const cached = await env.KV.get(cacheKey);
  if (cached) {
    try {
      positions = JSON.parse(cached) as string[];
    } catch {
      positions = null;
    }
  }
  if (!positions) {
    const [y, m] = ref.mes.split('-');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10_000);
    let res: Response;
    try {
      res = await deps.fetch(`https://api.chess.com/pub/player/${encodeURIComponent(ref.usuario)}/games/${y}/${m}`, {
        headers: { accept: 'application/json', 'user-agent': 'xadrez-tutor-server' },
        redirect: 'error',
        signal: ctl.signal,
      });
    } catch {
      return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 404) return { ok: false, status: 403, erro: 'partida_nao_verificada' };
    if (!res.ok) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
    let games: unknown;
    try {
      games = ((await res.json()) as { games?: unknown }).games;
    } catch {
      return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
    }
    const re = new RegExp(`^https://www\\.chess\\.com/game/(live|daily)/${ref.id}$`);
    const g = Array.isArray(games) ? (games as RawGame[]).find((x) => typeof x?.url === 'string' && re.test(x.url)) : undefined;
    positions = g ? finishedPositions(g) : null;
    if (!positions) return { ok: false, status: 403, erro: 'partida_nao_verificada' };
    await env.KV.put(cacheKey, JSON.stringify(positions), { expirationTtl: CACHE_TTL_S });
  }
  return positions.includes(posKey(req.fen)) ? { ok: true } : { ok: false, status: 403, erro: 'posicao_fora_da_partida' };
}
