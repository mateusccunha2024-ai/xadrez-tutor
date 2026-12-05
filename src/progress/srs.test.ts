import { describe, it, expect } from 'vitest';
import { newItem, review, dueItems, INTERVALS_DAYS } from './srs';

const DAY = 86400000;
const T0 = new Date(2026, 0, 1, 12).getTime(); // 12:00 local
const dayStart = (y: number, m: number, d: number) => new Date(y, m, d).getTime();

describe('srs', () => {
  const mk = () => newItem({ fen: 'f', bestMove: 'e2e4', theme: 'garfo' }, T0);
  it('item novo está disponível já', () => {
    const it0 = mk();
    expect(it0.stage).toBe(0);
    expect(dueItems([it0], T0)).toHaveLength(1);
    expect(it0.id).toBeTruthy();
  });
  it('acertos avançam 1,3,7,21 e ficam em 21', () => {
    let it0 = mk();
    let t = T0;
    const got: number[] = [];
    for (let i = 0; i < 5; i++) {
      it0 = review(it0, true, t);
      got.push(Math.round((it0.due - new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime()) / DAY));
      t = it0.due + 3_600_000; // 1h depois do início do dia de vencimento
    }
    expect(got).toEqual([1, 3, 7, 21, 21]);
    expect(INTERVALS_DAYS).toEqual([1, 3, 7, 21]);
  });
  it('vence no início do dia local + N dias (calendário, não 24h)', () => {
    const r = review(mk(), true, new Date(2026, 0, 1, 23, 30).getTime());
    expect(r.due).toBe(dayStart(2026, 0, 2)); // disponível já na manhã seguinte
    const sete = review({ ...mk(), stage: 2 }, true, new Date(2026, 2, 25, 18).getTime());
    expect(sete.due).toBe(dayStart(2026, 3, 1)); // cruza mudança de horário em alguns fusos
  });
  it('erro volta ao início e conta lapso', () => {
    let it0 = review(review(mk(), true, T0), true, T0);
    it0 = review(it0, false, T0);
    expect(it0.stage).toBe(0);
    expect(it0.lapses).toBe(1);
    expect(it0.due).toBe(dayStart(2026, 0, 2));
    expect(review(it0, true, T0).due).toBe(dayStart(2026, 0, 2));
  });
  it('dueItems filtra, ordena por vencimento e limita', () => {
    const a = { ...mk(), id: 'a', due: T0 - 2 * DAY };
    const b = { ...mk(), id: 'b', due: T0 - 5 * DAY };
    const c = { ...mk(), id: 'c', due: T0 + DAY };
    expect(dueItems([a, b, c], T0).map((i) => i.id)).toEqual(['b', 'a']);
    expect(dueItems([a, b, c], T0, 1).map((i) => i.id)).toEqual(['b']);
    expect(dueItems([], T0)).toEqual([]);
  });
});
