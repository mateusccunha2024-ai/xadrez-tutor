import { describe, expect, it } from 'vitest';
import { acharParecidas, assinatura, estruturaPeoes, fenValida, similarMaterial, similarPeoes, similaridade } from './similares';

const A = '4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 1';
const B = '4k3/pp3ppp/8/8/8/8/PP3PPP/4K2R w - - 0 1';
const C = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('similares', () => {
  it('valida FEN', () => { expect(fenValida(A)).toBe(true); expect(fenValida('lixo')).toBe(false); });
  it('posição igual é 1 e diferente é menor', () => {
    expect(similaridade(assinatura(A), assinatura(A))).toBeCloseTo(1, 5);
    expect(similaridade(assinatura(A), assinatura(B))).toBeGreaterThan(similaridade(assinatura(A), assinatura(C)));
  });
  it('material e peões', () => {
    expect(similarMaterial(assinatura(A), assinatura(C))).toBeLessThan(0.5);
    expect(similarPeoes(assinatura(A), assinatura(B))).toBe(1);
    expect(estruturaPeoes([2, 0, 0, 1, 0, 0, 0, 0])).toEqual({ ocupadas: 2, dobrados: 1, isolados: 2 });
  });
  it('ordena as mais parecidas', () => {
    const r = acharParecidas(A, [
      { id: 'c', fen: C, tipo: 'puzzle' },
      { id: 'b', fen: B, tipo: 'licao' },
      { id: 'x', fen: 'zzz', tipo: 'puzzle' },
    ], 5);
    expect(r.map((p) => p.id)).toEqual(['b', 'c']);
  });
});
