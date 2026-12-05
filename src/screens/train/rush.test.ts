import { describe, expect, it } from 'vitest';
import { BOT_RATING, botScoreAt, botSolveSeconds, botSuccessChance, duelResult, fmtClock, loadRecords, MODES, saveRecord, simulateBot, targetRating } from './rush';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

describe('rush', () => {
  it('tem 4 modos', () => expect(MODES.map((m) => m.id)).toEqual(['r3', 'r5', 'surv', 'duelo']));
  it('dificuldade sobe a cada acerto e tem teto', () => {
    expect(targetRating(1000, 3)).toBeGreaterThan(targetRating(1000, 0));
    expect(targetRating(2700, 50)).toBe(2800);
  });
  it('bot é mais lento e erra mais em puzzles difíceis', () => {
    const r = () => 0.5;
    expect(botSolveSeconds(2000, r)).toBeGreaterThan(botSolveSeconds(800, r));
    expect(botSuccessChance(2000)).toBeLessThan(botSuccessChance(BOT_RATING));
    expect(botSuccessChance(BOT_RATING)).toBeCloseTo(0.5);
  });
  it('simulação do bot é crescente e respeita a duração', () => {
    const t = simulateBot(1000, 180, seeded());
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((x, i) => x <= 180 && (i === 0 || x > t[i - 1]))).toBe(true);
    expect(botScoreAt(t, 0)).toBe(0);
    expect(botScoreAt(t, 180)).toBe(t.length);
  });
  it('resultado do duelo', () => {
    expect(duelResult(5, 3)).toBe('win');
    expect(duelResult(2, 3)).toBe('lose');
    expect(duelResult(3, 3)).toBe('draw');
  });
  it('recordes persistem só quando batidos', () => {
    const kv = mem();
    expect(saveRecord(kv, 'r3', 0).isNew).toBe(false);
    expect(saveRecord(kv, 'r3', 5).isNew).toBe(true);
    expect(saveRecord(kv, 'r3', 4).isNew).toBe(false);
    expect(loadRecords(kv).r3).toBe(5);
    kv.setItem('xt.corrida', 'lixo');
    expect(loadRecords(kv)).toEqual({});
  });
  it('relógio', () => expect(fmtClock(179.2)).toBe('3:00'));
});
