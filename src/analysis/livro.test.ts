import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { ehDeLivro } from './livro';
import { liveClassify } from '../screens/play/state';

const depois = (sans: string) => { const c = new Chess(); for (const s of sans.split(' ')) c.move(s); return c.fen(); };

describe('livro de aberturas', () => {
  it('reconhece aberturas além de 1.e4', () => {
    for (const l of ['e4', 'd4', 'c4', 'Nf3', 'g3', 'b3', 'f4', 'd4 d5 c4', 'd4 Nf6 c4 g6', 'c4 e5 Nc3', 'Nf3 d5 g3', 'e4 c5 Nf3 d6', 'd4 d5 Bf4'])
      expect(ehDeLivro(depois(l)), l).toBe(true);
  });
  it('lance fora da teoria não é de livro', () => {
    expect(ehDeLivro(depois('e4 e5 Qh5 Ke7'))).toBe(false);
    expect(ehDeLivro(depois('d4'), 30)).toBe(false);
  });
  it('professor ao vivo não chama 1.d4 de erro', () => {
    const r = liveClassify({ scoreCp: 40, mate: null }, { scoreCp: -200, mate: null }, 'w', depois('d4'));
    expect(r.cls).toBe('otimo');
  });
});
