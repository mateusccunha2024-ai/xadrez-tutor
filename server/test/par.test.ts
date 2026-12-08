import { describe, expect, it } from 'vitest';
import { chavePar, curtaSemRating, LANCES_MIN_DESAFIO, valeRating } from '../src/online/par';

const lances = (n: number) => Array.from({ length: n }, () => ({ uci: 'e2e4', san: 'e4', ms: 1, legais: 20 }));

describe('par: salvaguardas do rating entre amigos', () => {
  it('a chave do par não depende da ordem e muda por dia', () => {
    const t = Date.UTC(2026, 11, 7, 12);
    expect(chavePar('a', 'b', t)).toBe(chavePar('b', 'a', t));
    expect(chavePar('a', 'b', t)).not.toBe(chavePar('a', 'b', t + 86_400_000));
  });

  it('partida combinada curta não vale por nenhum motivo (mate combinado também); abortada e fila ficam de fora', () => {
    const curta = lances(LANCES_MIN_DESAFIO - 1);
    for (const motivo of ['desistencia', 'abandono', 'tempo', 'xeque-mate', 'empate-acordado']) {
      expect(curtaSemRating({ desafio: true, lances: curta, fim: { resultado: '1-0', motivo } })).toBe(true);
    }
    expect(curtaSemRating({ desafio: true, lances: lances(2), fim: { resultado: '1/2-1/2', motivo: 'abortada' } })).toBe(false);
    expect(curtaSemRating({ desafio: true, lances: lances(LANCES_MIN_DESAFIO), fim: { resultado: '1-0', motivo: 'desistencia' } })).toBe(false);
    expect(curtaSemRating({ desafio: false, lances: curta, fim: { resultado: '1-0', motivo: 'desistencia' } })).toBe(false);
    expect(curtaSemRating({ desafio: true, lances: curta })).toBe(false);
    expect(valeRating({ valendo: false, desafio: true, lances: lances(40), fim: { resultado: '1-0', motivo: 'xeque-mate' } })).toBe(false);
    expect(valeRating({ valendo: true, desafio: true, lances: curta, fim: { resultado: '1-0', motivo: 'tempo' } })).toBe(false);
  });
});
