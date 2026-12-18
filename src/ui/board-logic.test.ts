import { describe, expect, it } from 'vitest';
import { pecaCapturada } from './board-logic';

describe('pecaCapturada', () => {
  it('acha a peça tomada na casa de destino', () => {
    expect(pecaCapturada('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4', 'd5')).toEqual({ casa: 'd5', cor: 'black', papel: 'pawn' });
  });
  it('en passant: a peça some da casa ao lado', () => {
    expect(pecaCapturada('rnbqkbnr/ppp2ppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', 'e5', 'd6')).toEqual({ casa: 'd5', cor: 'black', papel: 'pawn' });
  });
  it('lance sem captura devolve null', () => {
    expect(pecaCapturada('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2', 'e4')).toBeNull();
  });
  it('dama preta tomando torre branca', () => {
    expect(pecaCapturada('4k3/8/8/8/8/8/8/R2qK3 b - - 0 1', 'd1', 'a1')).toEqual({ casa: 'a1', cor: 'white', papel: 'rook' });
  });
});
