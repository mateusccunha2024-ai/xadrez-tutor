import { describe, expect, it } from 'vitest';
import { evaluateMedals, MEDALS, newlyEarned, statsFrom, takeNewMedals, type Stats } from './achievements';
import type { Snapshot } from './snapshot';

const zero: Stats = { streak: 0, puzzlesSolved: 0, lessonsDone: 0, lessonsTotal: 20, games: 0, wonVsComputer: false, bestAccuracy: 0 };
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const snap = (o: Partial<Snapshot> = {}): Snapshot => ({
  profile: { nome: 'A', ratingEstimado: 800, nivelInicial: 800, partidas: 0, criadoEm: 0, id: 'x' } as unknown as Snapshot['profile'],
  games: [], streak: 0, hojeMin: 0, licoesConcluidas: [], ...o,
});
const ganhas = (s: Stats) => evaluateMedals(s).filter((m) => m.ganha).map((m) => m.medal.id);

describe('medalhas', () => {
  it('ids únicos e ~12', () => {
    expect(new Set(MEDALS.map((m) => m.id)).size).toBe(MEDALS.length);
    expect(MEDALS.length).toBeGreaterThanOrEqual(12);
  });
  it('nada ganho no zero', () => expect(ganhas(zero)).toEqual([]));
  it('limites de sequência e puzzles', () => {
    expect(ganhas({ ...zero, streak: 7 })).toEqual(['seq-3', 'seq-7']);
    expect(ganhas({ ...zero, puzzlesSolved: 99 })).toContain('puz-10');
    expect(ganhas({ ...zero, puzzlesSolved: 99 })).not.toContain('puz-100');
    expect(ganhas({ ...zero, puzzlesSolved: 500 })).toContain('puz-500');
  });
  it('lições, partidas, vitória e precisão', () => {
    expect(ganhas({ ...zero, lessonsDone: 20 })).toEqual(['lic-5', 'lic-todas']);
    expect(ganhas({ ...zero, games: 10 })).toEqual(['jog-1', 'jog-10']);
    expect(ganhas({ ...zero, wonVsComputer: true })).toEqual(['vit-1']);
    expect(ganhas({ ...zero, bestAccuracy: 89.4 })).toEqual([]);
    expect(ganhas({ ...zero, bestAccuracy: 90 })).toEqual(['prec-90']);
  });
  it('progresso limitado à meta', () => {
    const m = evaluateMedals({ ...zero, streak: 50 }).find((x) => x.medal.id === 'seq-30')!;
    expect([m.atual, m.meta]).toEqual([30, 30]);
  });
  it('newlyEarned ignora vistas', () => {
    expect(newlyEarned({ ...zero, streak: 3 }, ['seq-3'])).toEqual([]);
    expect(newlyEarned({ ...zero, streak: 3 }, []).map((m) => m.medal.id)).toEqual(['seq-3']);
  });
  it('statsFrom lê localStorage e partidas', () => {
    const st = mem();
    st.setItem('xt.puzzles', JSON.stringify({ rating: 900, played: 12, done: Array.from({ length: 12 }, (_, i) => `p${i}`) }));
    const s = statsFrom(snap({ streak: 4, games: [{ id: 'g', playedAt: 1, result: 1, opponentRating: 800, color: 'w', accuracy: 91 }] }), st);
    expect(s).toMatchObject({ streak: 4, puzzlesSolved: 12, games: 1, wonVsComputer: true, bestAccuracy: 91 });
  });
  it('takeNewMedals avisa uma vez', () => {
    const st = mem();
    const sn = snap({ streak: 3 });
    expect(takeNewMedals(sn, st).map((m) => m.medal.id)).toEqual(['seq-3']);
    expect(takeNewMedals(sn, st)).toEqual([]);
  });
});
