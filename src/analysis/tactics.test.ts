import { describe, expect, it } from 'vitest';
import { forks, hangingPieces, materialBalance, mateThreat, pins } from './tactics';

describe('tactics', () => {
  it('garfo de cavalo (rei + torre)', () => {
    const r = forks('3k3r/8/8/4N3/8/8/8/4K3 w - - 0 1', 'Nf7+');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tipo: 'garfo', peca: 'n', lance: 'Nf7+' });
    expect(r[0].casas).toEqual(['f7', 'd8', 'h8']);
  });
  it('lance sem garfo', () => {
    expect(forks('3k3r/8/8/4N3/8/8/8/4K3 w - - 0 1', 'Nd3')).toEqual([]);
    expect(forks('3k3r/8/8/4N3/8/8/8/4K3 w - - 0 1', 'Nh1')).toEqual([]); // ilegal
  });
  it('cravada absoluta', () => {
    const r = pins('4k3/4n3/8/8/8/8/8/4R1K1 b - - 0 1', 'b');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tipo: 'cravada', absoluta: true, peca: 'n', cravador: 'r', alvo: 'k' });
    expect(r[0].casas).toEqual(['e1', 'e7', 'e8']);
  });
  it('cravada relativa (bispo, cavalo, dama)', () => {
    const r = pins('3q2k1/8/5n2/6B1/8/8/8/6K1 b - - 0 1', 'b');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ absoluta: false, peca: 'n', cravador: 'b', alvo: 'q' });
    expect(pins('3q2k1/8/5n2/6B1/8/8/8/6K1 b - - 0 1', 'w')).toEqual([]);
  });
  it('peça pendurada', () => {
    const r = hangingPieces('4k3/8/8/8/4n2R/8/8/4K3 w - - 0 1', 'b');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tipo: 'pecaPendurada', peca: 'n', motivo: 'sem-defesa', casas: ['e4'] });
    expect(hangingPieces('4k3/8/8/8/4n2R/8/8/4K3 w - - 0 1', 'w')).toEqual([]);
  });
  it('dama defendida mas atacada por torre', () => {
    const r = hangingPieces('4k3/8/4p3/3q4/8/8/8/3RK3 b - - 0 1', 'b');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ peca: 'q', motivo: 'atacada-por-menor' });
  });
  it('mate em 1', () => {
    const r = mateThreat('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tipo: 'mateEm1', lance: 'Ra8#', casas: ['a1', 'a8'] });
    expect(mateThreat('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toEqual([]);
  });
  it('balanço de material', () => {
    expect(materialBalance('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').saldo).toBe(0);
    expect(materialBalance('4k3/8/8/8/4n2R/8/8/4K3 w - - 0 1')).toMatchObject({ brancas: 5, pretas: 3, saldo: 2 });
  });
  it('defensor cravado não conta como defesa', () => {
    // Cavalo f6 cravado pelo bispo b2 contra o rei g7: não pode recapturar em d5.
    const r = hangingPieces('8/6k1/5n2/3q4/8/8/1B6/3R2K1 b - - 0 1', 'b').find((f) => f.casas[0] === 'd5');
    expect(r).toMatchObject({ motivo: 'sem-defesa' });
  });
  it('atacante cravado não pode capturar', () => {
    // Bispo branco c3 cravado pelo bispo a5 contra o rei e1: não pode tomar o cavalo e5.
    expect(hangingPieces('6k1/8/8/b3n3/8/2B5/8/4K3 w - - 0 1', 'b').find((f) => f.casas[0] === 'e5')).toBeUndefined();
  });
  it('en passant conta como captura na casa do peão', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    const r = hangingPieces(fen, 'b');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ peca: 'p', casas: ['d5'], motivo: 'sem-defesa' });
  });
  it('xeque: só evasões contam como ataque', () => {
    // Rei branco e1 em xeque pela torre e8; cavalo branco d3 não pode capturar o peão f4 preto... só evasão vale.
    const fen = '4r1k1/8/8/8/5p2/3N4/8/4K3 w - - 0 1';
    const r = hangingPieces(fen, 'b').find((f) => f.casas[0] === 'f4');
    expect(r).toBeUndefined();
  });
});
