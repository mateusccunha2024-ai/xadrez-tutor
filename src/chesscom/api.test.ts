import { describe, expect, it, vi } from 'vitest';
import { ChessComError, getArchives, getMonthGames, getRecentFinishedGames, parseFinishedGame } from './api';

const side = (u: string, result = 'win') => ({ username: u, rating: 1500, result });
const game = (id: number, end: number, over: Record<string, unknown> = {}) => ({
  url: `https://www.chess.com/game/live/${id}`, pgn: '1. e4 e5', fen: 'rnbqkbnr/8/8/8/8/8/8/RNBQKBNR w - - 0 1',
  time_class: 'blitz', rules: 'chess', end_time: end, white: side('Mateus'), black: side('rival', 'resigned'), ...over,
});
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const A = 'https://api.chess.com/pub/player/mateus/games';
const noSleep = { sleep: async () => {} };

describe('api', () => {
  it('valida username sem chamar a rede', async () => {
    const f = vi.fn();
    await expect(getArchives('a/../b', { fetchFn: f })).rejects.toMatchObject({ code: 'invalid_username' });
    await expect(getArchives('ab', { fetchFn: f })).rejects.toBeInstanceOf(ChessComError);
    expect(f).not.toHaveBeenCalled();
  });
  it('getArchives filtra URLs inválidas', async () => {
    const f = vi.fn(async (..._a: unknown[]) => json({ archives: [`${A}/2024/01`, 'https://evil.com/x', 5] }));
    expect(await getArchives('Mateus', { fetchFn: f })).toEqual([`${A}/2024/01`]);
    expect(f.mock.calls[0]?.[0]).toBe('https://api.chess.com/pub/player/mateus/games/archives');
  });
  it('getMonthGames normaliza e descarta não terminados/malformados', async () => {
    const f = async () => json({ games: [
      game(1, 100), game(2, 0), game(3, 100, { white: side('Mateus', '') }),
      game(4, 100, { url: 'http://x' }), 'lixo', null, game(5, 100, { rules: 'chess960' }),
      game(6, 100, { white: { username: 'x', rating: 'a', result: 'win' } }),
      game(7, 100, { white: side('Mateus', 'inprogress') }),
    ] });
    const g = await getMonthGames(`${A}/2024/01`, { fetchFn: f });
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ endTime: 100, timeClass: 'blitz', userColor: 'white' });
    expect(g[0].black.result).toBe('resigned');
  });
  it('getMonthGames rejeita URL fora da API', async () => {
    const f = vi.fn();
    await expect(getMonthGames('https://evil.com/a', { fetchFn: f })).rejects.toMatchObject({ code: 'invalid_url' });
    expect(f).not.toHaveBeenCalled();
  });
  it('404 e JSON inválido', async () => {
    await expect(getArchives('mateus', { fetchFn: async () => json({}, 404) })).rejects.toMatchObject({ code: 'not_found' });
    await expect(getArchives('mateus', { fetchFn: async () => json({ x: 1 }) })).rejects.toMatchObject({ code: 'bad_json' });
    await expect(getArchives('mateus', { fetchFn: async () => new Response('<html', { status: 200 }) })).rejects.toMatchObject({ code: 'bad_json' });
  });
  it('429 respeita Retry-After e tenta de novo', async () => {
    const sleep = vi.fn(async () => {});
    const f = vi.fn()
      .mockResolvedValueOnce(json({}, 429, { 'Retry-After': '3' }))
      .mockResolvedValueOnce(json({ archives: [] }));
    expect(await getArchives('mateus', { fetchFn: f, sleep })).toEqual([]);
    expect(sleep).toHaveBeenCalledWith(3000);
  });
  it('429 persistente vira rate_limited', async () => {
    const f = vi.fn(async () => json({}, 429));
    await expect(getArchives('mateus', { fetchFn: f, ...noSleep, maxRetries: 1 })).rejects.toMatchObject({ code: 'rate_limited' });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('timeout', async () => {
    const f = (_u: unknown, init?: RequestInit) => new Promise<Response>((_r, rej) => {
      init?.signal?.addEventListener('abort', () => rej(new Error('abort')));
    });
    await expect(getArchives('mateus', { fetchFn: f as typeof fetch, timeoutMs: 10 })).rejects.toMatchObject({ code: 'timeout' });
  });
  it('uma requisição por vez', async () => {
    let active = 0, max = 0;
    const f = async () => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, 5)); active--; return json({ archives: [] }); };
    await Promise.all([getArchives('mateus', { fetchFn: f }), getArchives('mateus', { fetchFn: f }), getArchives('mateus', { fetchFn: f })]);
    expect(max).toBe(1);
  });
  it('getRecentFinishedGames: mais recentes primeiro, respeita limite', async () => {
    const f = vi.fn(async (u: unknown) => {
      const url = String(u);
      if (url.endsWith('/archives')) return json({ archives: [`${A}/2024/01`, `${A}/2024/02`] });
      if (url.endsWith('/02')) return json({ games: [game(3, 300), game(4, 400)] });
      return json({ games: [game(1, 100), game(2, 200)] });
    });
    const g = await getRecentFinishedGames('mateus', 3, { fetchFn: f });
    expect(g.map((x) => x.endTime)).toEqual([400, 300, 200]);
    expect(await getRecentFinishedGames('mateus', 0, { fetchFn: f })).toEqual([]);
  });
  it('parseFinishedGame: userColor black e desconhecido', () => {
    expect(parseFinishedGame(game(1, 5), 'rival')?.userColor).toBe('black');
    expect(parseFinishedGame(game(1, 5), 'outro')?.userColor).toBeNull();
  });
});
