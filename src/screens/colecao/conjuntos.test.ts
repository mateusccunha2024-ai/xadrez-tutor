import { describe, expect, it } from 'vitest';
import { SKINS } from '../../../server/src/economia/skins';
import { COLECOES } from '../../../server/src/economia/historia';
import { marcosTela, progressoColecao, prontosDe, totalColecao } from './conjuntos';

const col = COLECOES[0].id;
const itens = SKINS.filter((s) => s.col === col).map((s) => s.id);

describe('coleções com bônus na tela', () => {
  it('conta só itens da coleção', () => {
    expect(progressoColecao(col, [...itens.slice(0, 3), 'outra-coisa'])).toBe(3);
    expect(totalColecao(col)).toBe(itens.length);
  });
  it('mostra o que falta, o que está pronto e o que já foi pego', () => {
    const [a, b, c] = marcosTela(col, itens.slice(0, Math.ceil(itens.length * 0.7)), 1);
    expect(a.estado).toBe('pego');
    expect(b.estado).toBe('pronto');
    expect(c.estado).toBe('falta');
    expect(c.faltam).toBe(itens.length - Math.ceil(itens.length * 0.7));
    expect(c.exclusivo).toBe(true);
  });
  it('conta os prêmios prontos', () => {
    expect(prontosDe(col, itens, 0)).toBe(3);
    expect(prontosDe(col, itens, 3)).toBe(0);
    expect(prontosDe(col, [], 0)).toBe(0);
  });
});
