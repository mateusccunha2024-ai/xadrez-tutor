import { describe, expect, it } from 'vitest';
import {
  START_FEN, addLine, cacheKey, canSave, checkAnswer, dueLines, explorerUrl, formatSans, friendlyError, isOwnPly, makeExplorer,
  parseExplorer, parseRepertorio, percents, playLine, removeLine, reviewLine, formatGames,
} from './aberturas';

const sample = {
  white: 600, draws: 100, black: 300,
  moves: [
    { uci: 'e2e4', san: 'e4', white: 400, draws: 60, black: 200, averageRating: 1700 },
    { uci: 'd2d4', san: 'd4', white: 200, draws: 40, black: 100 },
    { bad: true },
  ],
  opening: { eco: 'B00', name: 'King\'s Pawn' },
};

describe('explorador', () => {
  it('monta a URL pública com os filtros', () => {
    const u = explorerUrl(START_FEN);
    expect(u).toContain('https://explorer.lichess.ovh/lichess?variant=standard&fen=');
    expect(u).toContain('speeds=blitz,rapid&ratings=1600,1800');
    expect(u).not.toMatch(/token|access/i);
  });
  it('lê a resposta e ignora lances inválidos', () => {
    const d = parseExplorer(sample)!;
    expect(d.games).toBe(1000);
    expect(d.moves).toHaveLength(2);
    expect(d.moves[0]).toMatchObject({ san: 'e4', games: 660 });
    expect(d.opening).toBe("King's Pawn");
    expect(parseExplorer(null)).toBeNull();
    expect(parseExplorer({ moves: 'x' })).toBeNull();
    expect(parseExplorer({ moves: [] })!.opening).toBeNull();
  });
  it('porcentagens somam 100', () => {
    expect(percents(600, 100, 300)).toEqual([60, 10, 30]);
    expect(percents(1, 1, 1).reduce((a, b) => a + b)).toBe(100);
    expect(percents(0, 0, 0)).toEqual([0, 0, 0]);
    expect(formatGames(1500000)).toBe('1,5 mi');
    expect(formatGames(12345)).toBe('12 mil');
  });
  it('cache em memória evita nova consulta', async () => {
    let n = 0;
    const c = makeExplorer(async () => { n++; return sample; });
    await c.get(START_FEN);
    await c.get(START_FEN.replace(' 0 1', ' 5 9'));
    expect(n).toBe(1);
    expect(cacheKey(START_FEN)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
  });
  it('429 pausa as consultas e dá mensagem amigável', async () => {
    let t = 0, n = 0;
    const c = makeExplorer(async () => { n++; throw new Error('HTTP 429'); }, () => t, 60_000);
    await expect(c.get('8/8/8/8/8/8/8/K6k w - - 0 1')).rejects.toThrow('RATE_LIMIT');
    await expect(c.get('8/8/8/8/8/8/8/K5k1 w - - 0 1')).rejects.toThrow('RATE_LIMIT');
    expect(n).toBe(1); // a segunda nem saiu
    t = 61_000;
    await expect(c.get('8/8/8/8/8/8/8/K4k2 w - - 0 1')).rejects.toThrow('RATE_LIMIT');
    expect(n).toBe(2);
    expect(friendlyError(new Error('RATE_LIMIT'))).toMatch(/limitou/);
    expect(friendlyError(new Error('Failed to fetch'))).toMatch(/Sem conexão/);
    expect(friendlyError(new Error('HTTP 503'))).toMatch(/instável/);
  });
});

describe('repertório', () => {
  const E4E5 = ['e2e4', 'e7e5', 'g1f3'];
  it('toca linhas e formata', () => {
    const p = playLine(E4E5)!;
    expect(p.sans).toEqual(['e4', 'e5', 'Nf3']);
    expect(formatSans(p.sans)).toBe('1. e4 e5 2. Nf3');
    expect(playLine(['e2e5'])).toBeNull();
  });
  it('regras de salvar: cor, tamanho e duplicata', () => {
    expect(canSave('w', 1)).toBe(true);
    expect(canSave('b', 1)).toBe(false);
    let r = addLine([], 'b', ['e2e4'], 'x', 1);
    expect(r.added).toBe(false);
    r = addLine([], 'w', E4E5, 'Italiana', 1000);
    expect(r.added).toBe(true);
    expect(addLine(r.lines, 'w', E4E5, 'de novo', 2).added).toBe(false);
    expect(addLine(r.lines, 'b', E4E5, 'pretas', 2).added).toBe(true);
    expect(addLine(r.lines, 'w', ['e2e5'], 'ilegal', 2).added).toBe(false);
    expect(removeLine(r.lines, r.lines[0].id)).toHaveLength(0);
  });
  it('confere o lance certo só na vez do aluno', () => {
    const { lines } = addLine([], 'w', E4E5, 'L', 1);
    const l = lines[0];
    expect(isOwnPly('w', 0)).toBe(true);
    expect(isOwnPly('b', 0)).toBe(false);
    expect(checkAnswer(l, 0, 'e2e4')).toBe(true);
    expect(checkAnswer(l, 0, 'd2d4')).toBe(false);
    expect(checkAnswer(l, 1, 'e7e5')).toBe(false); // lance do adversário
    expect(checkAnswer(l, 2, 'g1f3')).toBe(true);
  });
  it('revisão espaçada: acerto adia, erro volta a 1 dia', () => {
    const day = 86400000;
    const base = new Date(2026, 0, 10, 12).getTime();
    const { lines } = addLine([], 'w', E4E5, 'L', base);
    expect(dueLines(lines, base)).toHaveLength(1);
    const ok = reviewLine(lines[0], true, base);
    expect(ok.ucis).toEqual(E4E5);
    expect(ok.color).toBe('w');
    expect(dueLines([ok], base)).toHaveLength(0);
    expect(dueLines([ok], base + 2 * day)).toHaveLength(1);
    const ok2 = reviewLine(ok, true, base + 2 * day);
    expect(ok2.stage).toBe(2);
    const bad = reviewLine(ok2, false, base + 5 * day);
    expect(bad.stage).toBe(0);
    expect(bad.lapses).toBe(1);
  });
  it('lê JSON ruim sem quebrar', () => {
    expect(parseRepertorio('{{')).toEqual([]);
    expect(parseRepertorio('{"a":1}')).toEqual([]);
    expect(parseRepertorio(JSON.stringify([{ id: 'a', color: 'w', ucis: ['e2e5'] }, { id: 'b', color: 'w', ucis: ['e2e4'], name: 'ok' }]))).toHaveLength(1);
  });
});
