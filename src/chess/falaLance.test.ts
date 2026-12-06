import { describe, expect, it } from 'vitest';
import { interpretarLance, normalizar } from './falaLance';

const INI = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('interpretarLance', () => {
  it('normaliza acentos e pontuação', () => { expect(normalizar('Cavalo, Três!')).toBe('cavalo tres'); });
  it('cavalo f3', () => {
    const r = interpretarLance('cavalo f3', INI);
    expect(r).toMatchObject({ ok: true, from: 'g1', to: 'f3', san: 'Nf3' });
  });
  it('peão sem nome: e4 e "e quatro"', () => {
    expect(interpretarLance('e4', INI)).toMatchObject({ ok: true, from: 'e2', to: 'e4' });
    expect(interpretarLance('é quatro', INI)).toMatchObject({ ok: true, to: 'e4' });
    expect(interpretarLance('cavalo efe três', INI)).toMatchObject({ ok: true, to: 'f3' });
  });
  it('"cavalo de f3" e "cavalo para f 3"', () => {
    expect(interpretarLance('cavalo de f3', INI)).toMatchObject({ ok: true, to: 'f3' });
    expect(interpretarLance('Cavalo para F 3', INI)).toMatchObject({ ok: true, to: 'f3' });
  });
  it('captura com bispo', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3';
    expect(interpretarLance('bispo toma d5', fen)).toMatchObject({ ok: true, from: 'c4', to: 'd5' });
    expect(interpretarLance('bispo toma e6', fen)).toMatchObject({ ok: false, motivo: 'ilegal' });
  });
  it('peão que toma: "e toma d5" e "exd5"', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    expect(interpretarLance('e toma d5', fen)).toMatchObject({ ok: true, from: 'e4', to: 'd5' });
    expect(interpretarLance('exd5', fen)).toMatchObject({ ok: true, from: 'e4', to: 'd5' });
  });
  it('roque pequeno e grande', () => {
    const fen = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1';
    expect(interpretarLance('roque pequeno', fen)).toMatchObject({ ok: true, from: 'e1', to: 'g1' });
    expect(interpretarLance('roque grande', fen)).toMatchObject({ ok: true, from: 'e1', to: 'c1' });
    expect(interpretarLance('roque', fen)).toMatchObject({ ok: false, motivo: 'ambiguo' });
  });
  it('ignora "xeque" e acha dama d8', () => {
    const fen = '3r2k1/8/8/8/8/8/8/3QK3 b - - 0 1';
    expect(interpretarLance('torre d1 xeque', fen)).toMatchObject({ ok: true, to: 'd1' });
  });
  it('dama d8 xeque', () => {
    const fen = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';
    expect(interpretarLance('dama d8 xeque', fen)).toMatchObject({ ok: true, from: 'd1', to: 'd8', san: 'Qd8+' });
  });
  it('ambíguo pede origem; coluna desambigua', () => {
    const fen = '4k3/8/8/8/8/8/4K3/R6R w - - 0 1';
    expect(interpretarLance('torre d1', fen)).toMatchObject({ ok: false, motivo: 'ambiguo' });
    expect(interpretarLance('torre a d1', fen)).toMatchObject({ ok: true, from: 'a1' });
    expect(interpretarLance('torre h1 d1', fen)).toMatchObject({ ok: true, from: 'h1' });
  });
  it('promoção', () => {
    const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
    expect(interpretarLance('a8', fen)).toMatchObject({ ok: true, promotion: 'q' });
    expect(interpretarLance('a8 promove cavalo', fen)).toMatchObject({ ok: true, promotion: 'n' });
  });
  it('origem e destino ("e2 e4")', () => {
    expect(interpretarLance('e2 e4', INI)).toMatchObject({ ok: true, from: 'e2', to: 'e4' });
  });
  it('ilegal e incompreensível', () => {
    expect(interpretarLance('cavalo e5', INI)).toMatchObject({ ok: false, motivo: 'ilegal' });
    expect(interpretarLance('bom dia', INI)).toMatchObject({ ok: false, motivo: 'nao-entendi' });
  });
});
