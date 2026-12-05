import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { FairPlayError, partidaOnlineAtiva, setPartidaOnline } from './fairplay';
import { apelidoValido, bloquear, destinos, formatarRelogio, lerBloqueados, lerHistorico, minhaCor, pgnParaUci, relogioAgora, resultadoPara, salvarRegistro, MAX_HIST, type Registro } from './state';
import type { Estado } from './protocol';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const est = (o: Partial<Estado> = {}): Estado => ({ t: 'estado', fen: new Chess().fen(), pgn: '', brancas: 'ana', pretas: 'beto', relogio: { b: 60000, p: 60000 }, vez: 'b', ...o });

describe('online/state', () => {
  it('formata relógio', () => { expect(formatarRelogio(65000)).toBe('1:05'); expect(formatarRelogio(-5)).toBe('0:00'); expect(formatarRelogio(59001)).toBe('1:00'); });
  it('só o lado da vez desconta', () => {
    expect(relogioAgora(est(), 1000, 3000)).toEqual({ b: 58000, p: 60000 });
    expect(relogioAgora(est({ vez: 'p' }), 1000, 3000)).toEqual({ b: 60000, p: 58000 });
    expect(relogioAgora(est({ fim: { resultado: '1-0', motivo: 'tempo' } }), 0, 9999)).toEqual({ b: 60000, p: 60000 });
  });
  it('cor e resultado', () => {
    expect(minhaCor(est(), 'beto')).toBe('p');
    expect(minhaCor(est(), 'zé')).toBeNull();
    expect(resultadoPara('1-0', 'b')).toBe(1); expect(resultadoPara('1-0', 'p')).toBe(0); expect(resultadoPara('1/2-1/2', 'p')).toBe(0.5);
  });
  it('destinos e pgn', () => {
    expect(destinos(new Chess().fen()).get('e2')).toEqual(['e3', 'e4']);
    const c = new Chess(); c.move('e4'); c.move('e5');
    expect(pgnParaUci(c.pgn())).toEqual(['e2e4', 'e7e5']);
  });
  it('histórico limitado e bloqueios sem duplicar', () => {
    const s = mem();
    for (let i = 0; i < MAX_HIST + 5; i++) salvarRegistro({ id: String(i), em: i, ritmo: '5+0', adversario: 'x', cor: 'b', resultado: 1, motivo: 'tempo', valendo: true, pgn: '' } as Registro, s);
    const h = lerHistorico(s);
    expect(h).toHaveLength(MAX_HIST); expect(h[0].id).toBe(String(MAX_HIST + 4));
    bloquear('x', s); bloquear('x', s);
    expect(lerBloqueados(s)).toEqual(['x']);
  });
  it('apelido', () => { expect(apelidoValido('Ana_1')).toBe(true); expect(apelidoValido('a')).toBe(false); expect(apelidoValido('a b c')).toBe(false); });
});

describe('fair play', () => {
  it('flag liga e desliga', () => {
    expect(partidaOnlineAtiva()).toBe(false);
    setPartidaOnline(true); expect(partidaOnlineAtiva()).toBe(true);
    setPartidaOnline(false); expect(partidaOnlineAtiva()).toBe(false);
    expect(new FairPlayError().message).toMatch(/Motor desligado/);
  });
});
