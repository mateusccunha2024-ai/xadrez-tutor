import { describe, it, expect } from 'vitest';
import { dayKey, registerActivity, streak, metGoal, DEFAULT_GOAL, estadoSequencia, aplicarReparo, diaAtivo, MAX_CONGELAMENTOS, REVISOES_REPARO, type HabitDays } from './habit';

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
  it('atravessa virada de mês', () => {
    const h = reg({}, d(2026, 1, 30), d(2026, 1, 31), d(2026, 2, 1));
    expect(streak(h, d(2026, 2, 1))).toBe(3);
  });
  it('a meta não decide a sequência: 1 exercício já conta', () => {
    const h = registerActivity({}, d(2026, 1, 5), 0, 1);
    expect(streak(h, d(2026, 1, 5))).toBe(1);
    expect(estadoSequencia(h, d(2026, 1, 5)).metaHoje).toBe(false);
    expect(estadoSequencia(registerActivity({}, d(2026, 1, 5), 10), d(2026, 1, 5)).metaHoje).toBe(true);
  });
  it('dia vazio não é ativo', () => {
    expect(diaAtivo({ minutes: 0, exercises: 0 })).toBe(false);
    expect(diaAtivo(undefined)).toBe(false);
  });
});

const seguidos = (ini: Date, n: number, h: HabitDays = {}) => {
  for (let i = 0; i < n; i++) h = registerActivity(h, new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i, 12), 0, 1);
  return h;
};

describe('congelamento ganho', () => {
  it('sem congelamento guardado, um dia perdido quebra', () => {
    const h = reg({}, d(2026, 1, 5), d(2026, 1, 6), d(2026, 1, 8));
    expect(streak(h, d(2026, 1, 8))).toBe(1);
  });
  it('ganha 1 a cada 7 dias e gasta no dia perdido', () => {
    let h = seguidos(d(2026, 1, 1), 7); // 1..7
    expect(estadoSequencia(h, d(2026, 1, 7)).congelamentos).toBe(1);
    h = reg(h, d(2026, 1, 9)); // 8 perdido
    const e = estadoSequencia(h, d(2026, 1, 9));
    expect(e.dias).toBe(8);
    expect(e.congelamentos).toBe(0);
    expect(e.historico['2026-01-08']).toBe('congelado');
  });
  it('guarda no máximo 2', () => {
    const h = seguidos(d(2026, 1, 1), 30);
    const e = estadoSequencia(h, d(2026, 1, 30));
    expect(e.congelamentos).toBe(MAX_CONGELAMENTOS);
    expect(e.faltamParaCongelar).toBe(0);
  });
  it('dois congelamentos cobrem dois dias seguidos; o terceiro quebra', () => {
    let h = seguidos(d(2026, 1, 1), 14);
    h = reg(h, d(2026, 1, 17)); // 15 e 16 congelados
    expect(streak(h, d(2026, 1, 17))).toBe(15);
    h = reg(seguidos(d(2026, 1, 1), 14), d(2026, 1, 18)); // 15,16 congelados, 17 perdido
    expect(streak(h, d(2026, 1, 18))).toBe(1);
  });
  it('hoje sem atividade não quebra nem gasta congelamento', () => {
    const h = seguidos(d(2026, 1, 1), 7);
    const e = estadoSequencia(h, d(2026, 1, 8));
    expect(e.dias).toBe(7);
    expect(e.congelamentos).toBe(1);
    expect(e.ativoHoje).toBe(false);
  });
  it('conta quantos dias faltam para o próximo', () => {
    expect(estadoSequencia(seguidos(d(2026, 1, 1), 3), d(2026, 1, 3)).faltamParaCongelar).toBe(4);
  });
});

describe('reparo', () => {
  it('quebra de ontem pode ser reparada com revisões hoje', () => {
    let h = seguidos(d(2026, 1, 1), 4); // 1..4, 5 perdido
    let e = estadoSequencia(h, d(2026, 1, 6));
    expect(e.dias).toBe(0);
    expect(e.reparavel).toBe('2026-01-05');
    expect(e.sequenciaAntesDoReparo).toBe(4);
    expect(aplicarReparo(h, d(2026, 1, 6))).toBeNull();
    h = registerActivity(h, d(2026, 1, 6), 2, 6, REVISOES_REPARO);
    const r = aplicarReparo(h, d(2026, 1, 6))!;
    expect(r['2026-01-05'].reparado).toBe(true);
    e = estadoSequencia(r, d(2026, 1, 6));
    expect(e.dias).toBe(5);
    expect(e.reparavel).toBeNull();
    expect(e.historico['2026-01-05']).toBe('reparado');
  });
  it('não há reparo depois de dois dias', () => {
    const h = seguidos(d(2026, 1, 1), 4);
    expect(estadoSequencia(h, d(2026, 1, 7)).reparavel).toBeNull();
  });
  it('não há reparo sem sequência antes', () => {
    expect(estadoSequencia({}, d(2026, 1, 7)).reparavel).toBeNull();
  });
  it('soma revisões no registro do dia', () => {
    let h = registerActivity({}, d(2026, 1, 6), 1, 1, 2);
    h = registerActivity(h, d(2026, 1, 6), 1, 1, 3);
    expect(h['2026-01-06'].revisoes).toBe(5);
    expect(registerActivity({}, d(2026, 1, 6), 1, 1)['2026-01-06'].revisoes).toBeUndefined();
  });
});
