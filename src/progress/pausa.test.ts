import { describe, expect, it } from 'vitest';
import { PAUSA, adiar, deveSugerir, minutosDeUso, novoEstado, parsePausa, tocar } from './pausa';

const MIN = 60_000;

/** Simula uso contínuo: uma interação por minuto. */
function usar(min: number, t0 = 0) {
  let e = novoEstado(t0);
  for (let m = 1; m <= min; m++) e = tocar(e, t0 + m * MIN);
  return e;
}

describe('pausa saudável', () => {
  it('não sugere antes de 40 min de uso contínuo', () => {
    expect(deveSugerir(usar(39), 39 * MIN)).toBe(false);
  });
  it('sugere aos 40 min e conta os minutos', () => {
    const e = usar(40);
    expect(deveSugerir(e, 40 * MIN)).toBe(true);
    expect(minutosDeUso(e, 40 * MIN)).toBe(40);
  });
  it('nunca sugere em partida online', () => {
    expect(deveSugerir(usar(60), 60 * MIN, true)).toBe(false);
  });
  it('continuar adia 20 min', () => {
    let e = adiar(usar(40), 40 * MIN);
    for (let m = 41; m <= 59; m++) e = tocar(e, m * MIN);
    expect(deveSugerir(e, 59 * MIN)).toBe(false);
    expect(deveSugerir(tocar(e, 60 * MIN), 60 * MIN)).toBe(true);
  });
  it('5 min parado vale como pausa e zera a conta', () => {
    const t = 39 * MIN + PAUSA.descansoMs;
    const depois = tocar(usar(39), t);
    expect(depois.inicio).toBe(t);
    expect(deveSugerir(depois, t + MIN)).toBe(false);
    expect(deveSugerir(usar(45), 45 * MIN + PAUSA.descansoMs)).toBe(false);
  });
  it('relógio voltando ou estado corrompido começam do zero', () => {
    expect(tocar(usar(30, 100 * MIN), 50 * MIN).inicio).toBe(50 * MIN);
    expect(parsePausa('{"inicio":1}')).toBeNull();
    expect(parsePausa('lixo')).toBeNull();
    expect(parsePausa(JSON.stringify(novoEstado(5)))).toEqual(novoEstado(5));
    expect(deveSugerir(null, 0)).toBe(false);
  });
});
