import { describe, expect, it } from 'vitest';
import { averageAccuracy, byColor, byHour, byLevel, monthCompare, ratingChange, winRate, type GameStat } from './stats';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime();
const g = (o: Partial<GameStat>): GameStat => ({ playedAt: at(2026, 11, 1), result: 1, opponentRating: 1000, color: 'w', ...o });

describe('stats', () => {
  it('precisão média ignora partidas sem precisão', () => {
    expect(averageAccuracy([g({ accuracy: 80 }), g({ accuracy: 90 }), g({})])).toBe(85);
    expect(averageAccuracy([g({})])).toBeNull();
  });
  it('por cor soma V/E/D e ignora partida sem adversário (amigo)', () => {
    const r = byColor([g({ color: 'w', result: 1 }), g({ color: 'w', result: 0 }), g({ color: 'b', result: 0.5 }), g({ color: 'b', opponentRating: 0 })]);
    expect(r.w).toEqual({ v: 1, e: 0, d: 1, n: 2 });
    expect(r.b).toEqual({ v: 0, e: 1, d: 0, n: 1 });
    expect(winRate(r.w)).toBe(50);
    expect(winRate(r.b)).toBe(50);
  });
  it('por nível usa faixas do rating do adversário', () => {
    const r = byLevel([g({ opponentRating: 500 }), g({ opponentRating: 1100, result: 0 }), g({ opponentRating: 1500 }), g({ opponentRating: 1900 })]);
    expect(r.map((x) => x.t.n)).toEqual([1, 1, 1, 1]);
    expect(r[1].t.d).toBe(1);
  });
  it('por horário separa em 4 períodos', () => {
    const r = byHour([g({ playedAt: at(2026, 5, 1, 3) }), g({ playedAt: at(2026, 5, 1, 8) }), g({ playedAt: at(2026, 5, 1, 13) }), g({ playedAt: at(2026, 5, 1, 23) }), g({ playedAt: at(2026, 5, 1, 18) })]);
    expect(r.map((x) => x.t.n)).toEqual([1, 1, 1, 2]);
  });
  it('compara o mês atual com o anterior (inclusive virada de ano)', () => {
    const now = new Date(2026, 0, 15);
    const r = monthCompare([g({ playedAt: at(2026, 0, 3), result: 1, accuracy: 90 }), g({ playedAt: at(2025, 11, 20), result: 0, accuracy: 70 }), g({ playedAt: at(2025, 11, 21), result: 1, accuracy: 80 }), g({ playedAt: at(2025, 10, 1) })], now);
    expect(r.atual).toEqual({ n: 1, taxa: 100, precisao: 90 });
    expect(r.anterior).toEqual({ n: 2, taxa: 50, precisao: 75 });
  });
  it('mudança de rating precisa de 2 pontos', () => {
    expect(ratingChange([{ rating: 800 }])).toBeNull();
    expect(ratingChange([{ rating: 800 }, { rating: 790 }, { rating: 830 }])).toEqual({ de: 800, para: 830, delta: 30 });
  });
});
