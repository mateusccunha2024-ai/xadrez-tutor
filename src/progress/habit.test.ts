import { describe, it, expect } from 'vitest';
import { dayKey, registerActivity, streak, metGoal, semanaSequencia, DEFAULT_GOAL, type HabitDays } from './habit';

const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h);

function reg(days: HabitDays, ...dates: Date[]) {
  for (const dt of dates) days = registerActivity(days, dt, 10, 0);
  return days;
}

describe('habit', () => {
  it('dayKey usa fuso local', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });
  it('acumula minutos e exercícios no dia', () => {
    let h = registerActivity({}, d(2026, 1, 5), 4, 1);
    h = registerActivity(h, d(2026, 1, 5, 20), 6, 2);
    expect(h['2026-01-05']).toEqual({ minutes: 10, exercises: 3 });
  });
  it('metGoal por minutos ou exercícios', () => {
    expect(metGoal({ minutes: 10, exercises: 0 }, DEFAULT_GOAL)).toBe(true);
    expect(metGoal({ minutes: 9, exercises: 0 }, DEFAULT_GOAL)).toBe(false);
    expect(metGoal(undefined, DEFAULT_GOAL)).toBe(false);
    expect(metGoal({ minutes: 1, exercises: 5 }, { minutes: 10, exercises: 5 })).toBe(true);
  });
  it('rejeita valores negativos', () => {
    expect(() => registerActivity({}, d(2026, 1, 1), -1, 0)).toThrow();
  });
  it('streak consecutivo e hoje pendente conta ontem', () => {
    const h = reg({}, d(2026, 1, 3), d(2026, 1, 4), d(2026, 1, 5));
    expect(streak(h, d(2026, 1, 5))).toBe(3);
    expect(streak(h, d(2026, 1, 6))).toBe(3);
  });
  it('streak zera após dias perdidos (2+ sem atividade)', () => {
    const h = reg({}, d(2026, 1, 1), d(2026, 1, 2));
    expect(streak(h, d(2026, 1, 5))).toBe(0);
    expect(streak({}, d(2026, 1, 5))).toBe(0);
  });
  it('congelamento: 1 dia perdido por semana é perdoado', () => {
    // seg 5, ter 6, (qua 7 perdido), qui 8
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6), d(2026, 1, 8));
    expect(streak(h, d(2026, 1, 8))).toBe(3);
  });
  it('congelamento só uma vez por semana', () => {
    // seg 5, (ter 6 perdido), qua 7, (qui 8 perdido), sex 9
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 7), d(2026, 1, 9));
    expect(streak(h, d(2026, 1, 9))).toBe(2);
  });
  it('congelamento pode ser desligado', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6), d(2026, 1, 8));
    expect(streak(h, d(2026, 1, 8), DEFAULT_GOAL, false)).toBe(1);
  });
  it('atravessa virada de mês', () => {
    const h = reg({}, d(2026, 1, 30), d(2026, 1, 31), d(2026, 2, 1));
    expect(streak(h, d(2026, 2, 1))).toBe(3);
  });
  it('respeita meta personalizada', () => {
    const h = registerActivity({}, d(2026, 1, 5), 5, 0);
    expect(streak(h, d(2026, 1, 5), { minutes: 5, exercises: 0 })).toBe(1);
    expect(streak(h, d(2026, 1, 5), { minutes: 15, exercises: 0 })).toBe(0);
  });
});

describe('semanaSequencia', () => {
  // Semana de seg 5/1/2026 a dom 11/1/2026.
  const estados = (h: HabitDays, hoje: Date, goal = DEFAULT_GOAL) => semanaSequencia(h, hoje, goal).map((x) => x.estado);

  it('devolve 7 dias de segunda a domingo com letras', () => {
    const s = semanaSequencia({}, d(2026, 1, 8));
    expect(s.map((x) => x.dia)).toEqual(['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11']);
    expect(s.map((x) => x.letra).join('')).toBe('STQQSSD');
  });
  it('domingo pertence à semana que começou na segunda anterior', () => {
    expect(semanaSequencia({}, d(2026, 1, 11))[0].dia).toBe('2026-01-05');
  });
  it('feito, hoje pendente, futuro e perdido', () => {
    const h = reg({}, d(2026, 1, 6), d(2026, 1, 7));
    expect(estados(h, d(2026, 1, 8))).toEqual(['perdido', 'feito', 'feito', 'hoje', 'futuro', 'futuro', 'futuro']);
  });
  it('hoje cumprido vira feito', () => {
    const h = reg({}, d(2026, 1, 8));
    expect(estados(h, d(2026, 1, 8))[3]).toBe('feito');
  });
  it('marca o dia coberto pelo congelamento (mesma regra de streak)', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6), d(2026, 1, 8));
    expect(estados(h, d(2026, 1, 9))).toEqual(['feito', 'feito', 'congelado', 'feito', 'hoje', 'futuro', 'futuro']);
    expect(streak(h, d(2026, 1, 9))).toBe(3);
  });
  it('só um congelado por semana; o segundo buraco é perdido', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 7), d(2026, 1, 9));
    expect(estados(h, d(2026, 1, 9))).toEqual(['feito', 'perdido', 'feito', 'congelado', 'feito', 'futuro', 'futuro']);
  });
  it('sem congelamento quando o dia anterior não foi cumprido', () => {
    const h = reg({}, d(2026, 1, 8));
    expect(estados(h, d(2026, 1, 9))).toEqual(['perdido', 'perdido', 'perdido', 'feito', 'hoje', 'futuro', 'futuro']);
  });
  it('ontem perdido e anteontem feito: ontem congelado (corrente segue viva)', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6));
    expect(estados(h, d(2026, 1, 8))).toEqual(['feito', 'feito', 'congelado', 'hoje', 'futuro', 'futuro', 'futuro']);
  });
  it('congelamento desligado: nada congelado', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6), d(2026, 1, 8));
    expect(semanaSequencia(h, d(2026, 1, 9), DEFAULT_GOAL, false).map((x) => x.estado)).not.toContain('congelado');
  });
  it('respeita a meta', () => {
    const h = registerActivity({}, d(2026, 1, 5), 5, 0);
    expect(estados(h, d(2026, 1, 6), { minutes: 5, exercises: 0 })[0]).toBe('feito');
    expect(estados(h, d(2026, 1, 6), { minutes: 15, exercises: 0 })[0]).toBe('perdido');
  });
});
