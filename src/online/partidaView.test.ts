import { describe, expect, it } from 'vitest';
import { lancesSan, materialDoFen, nivelTempo, paresDeLances, textoDelta } from './partidaView';

describe('material', () => {
  it('posição inicial: nada capturado, saldo 0', () => {
    const m = materialDoFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(m.capturadas).toEqual({ b: [], p: [] });
    expect(m.saldo).toBe(0);
  });
  it('conta o que cada lado capturou e o saldo', () => {
    // brancas sem a dama; pretas sem um peão e um cavalo
    const m = materialDoFen('rnbqkb1r/ppppppp1/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1');
    expect(m.capturadas.p).toEqual(['q']);
    expect(m.capturadas.b).toEqual(['n', 'p']);
    expect(m.saldo).toBe(-9 + 4);
  });
  it('promoção não gera captura negativa', () => {
    const m = materialDoFen('4k3/8/8/8/8/8/8/QQ2K3 w - - 0 1');
    expect(m.capturadas.p).toEqual(['r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p']);
    expect(m.saldo).toBe(18);
  });
});

describe('lances', () => {
  it('SAN e pares numerados', () => {
    const l = lancesSan('1. e4 e5 2. Nf3');
    expect(l).toEqual(['e4', 'e5', 'Nf3']);
    expect(paresDeLances(l)).toEqual([{ n: 1, b: 'e4', p: 'e5' }, { n: 2, b: 'Nf3', p: undefined }]);
    expect(lancesSan('lixo')).toEqual([]);
  });
});

describe('alerta de tempo', () => {
  it('níveis', () => {
    expect(nivelTempo(60_000)).toBe('ok');
    expect(nivelTempo(25_000)).toBe('baixo');
    expect(nivelTempo(5_000)).toBe('critico');
    expect(nivelTempo(50_000, 900_000)).toBe('baixo');
  });
});

describe('textoDelta (fim de partida valendo rating)', () => {
  it('mostra ganho, perda e empate de rating contra o adversário', () => {
    expect(textoDelta(12, 'Beto')).toBe('+12 de rating contra Beto.');
    expect(textoDelta(-9, 'Beto')).toBe('−9 de rating contra Beto.');
    expect(textoDelta(0, 'Beto')).toBe('Rating igual contra Beto.');
  });
});
