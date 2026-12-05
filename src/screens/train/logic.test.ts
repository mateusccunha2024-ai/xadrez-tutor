import { describe, expect, it } from 'vitest';
import { normalizePuzzle, checkMove } from '../../content/puzzles';
import {
  applyPuzzleResult, applyUciFen, eloAfter, legalDests, loadLessonsDone, loadPuzzleState, markLessonDone,
  moduleProgress, normalizeBestMove, sanLine, themeChoices, toUci, turnColor, type KV,
} from './logic';

const mk = (): KV => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };
const raw = { id: 'p1', fen: '4k3/8/8/8/8/8/8/R3K3 b - - 0 1', moves: 'e8e7 a1a7', rating: 900, themes: 'fork endgame' };

describe('treinar/logic', () => {
  it('lances legais e UCI', () => {
    const d = legalDests('4k3/8/8/8/8/8/8/R3K3 w - - 0 1');
    expect(d.get('a1')).toContain('a8');
    expect(toUci('e7', 'e8', 'q')).toBe('e7e8q');
    expect(applyUciFen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8')).toContain('R3k3');
    expect(applyUciFen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1b3')).toBeNull();
    expect(turnColor('4k3/8/8/8/8/8/8/R3K3 b - - 0 1')).toBe('black');
  });
  it('normaliza melhor lance em SAN ou UCI', () => {
    const fen = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1';
    expect(normalizeBestMove(fen, 'a1a8')).toBe('a1a8');
    expect(normalizeBestMove(fen, 'Ra8+')).toBe('a1a8');
    expect(normalizeBestMove(fen, 'Zz9')).toBeNull();
    expect(sanLine(fen, ['a1a8'], (s) => s.replace('R', 'T'))).toEqual(['Ta8+']);
  });
  it('Elo de puzzles', () => {
    expect(eloAfter(1000, 1000, 1, 0)).toBe(1020);
    expect(eloAfter(1000, 1000, 0, 0)).toBe(980);
    expect(eloAfter(1000, 1000, 1, 40)).toBe(1010);
    expect(eloAfter(100, 2000, 0, 0)).toBe(100);
  });
  it('estado de puzzles: resultado, ids e contador do dia', () => {
    const store = mk();
    const day1 = new Date(2026, 0, 5, 10);
    let s = loadPuzzleState(store, 800, day1);
    expect(s.rating).toBe(800);
    const p = normalizePuzzle(raw)!;
    s = applyPuzzleResult(s, p, 1, day1);
    expect(s.done).toEqual(['p1']);
    expect(s.day.count).toBe(1);
    expect(s.rating).toBeGreaterThan(800);
    s = applyPuzzleResult(s, p, 0, day1);
    expect(s.done).toEqual(['p1']);
    expect(s.day).toMatchObject({ count: 2, solved: 1 });
    const next = loadPuzzleState({ getItem: () => JSON.stringify(s), setItem() {} }, 800, new Date(2026, 0, 6));
    expect(next.day.count).toBe(0);
    expect(next.done).toEqual(['p1']);
  });
  it('puzzle normalizado confere com checkMove', () => {
    const p = normalizePuzzle(raw)!;
    expect(checkMove(p, 0, p.moves[0]).correct).toBe(true);
  });
  it('temas: fracos primeiro, só os com nome PT-BR', () => {
    const pool = [normalizePuzzle(raw)!, normalizePuzzle({ ...raw, id: 'p2', themes: 'pin xyz' })!];
    const c = themeChoices(pool, ['pin', 'mateIn1']);
    expect(c[0]).toEqual({ id: 'pin', weak: true });
    expect(c.map((x) => x.id)).not.toContain('xyz');
    expect(c.map((x) => x.id)).not.toContain('mateIn1');
  });
  it('lições concluídas persistem sem duplicar', () => {
    const store = mk();
    expect(loadLessonsDone(store)).toEqual([]);
    markLessonDone(store, 'a'); markLessonDone(store, 'a'); markLessonDone(store, 'b');
    expect(loadLessonsDone(store)).toEqual(['a', 'b']);
    expect(moduleProgress(['a', 'b', 'c', 'd'], ['a', 'b'])).toBe(50);
  });
});
