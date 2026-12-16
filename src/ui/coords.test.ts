import { describe, expect, it } from 'vitest';
import { coordLabel, isLightSquare } from './board-logic';
import { BOARDS } from './boards';
import { FREE_BOARDS, FREE_PIECES, LOJA_PECAS, PIECE_SETS } from './collection';

describe('coordenadas nas casas', () => {
  it('a1 é escura e a8 é clara', () => {
    expect(isLightSquare('a1')).toBe(false);
    expect(isLightSquare('h1')).toBe(true);
    expect(isLightSquare('a8')).toBe(true);
    expect(isLightSquare('h8')).toBe(false);
  });
  it('brancas embaixo: 1 e a ficam em casa escura (texto claro), 2 e b em casa clara', () => {
    expect(coordLabel('rank', 1, 'white')).toEqual({ square: 'a1', textLight: true });
    expect(coordLabel('rank', 2, 'white')).toEqual({ square: 'a2', textLight: false });
    expect(coordLabel('file', 1, 'white')).toEqual({ square: 'a1', textLight: true });
    expect(coordLabel('file', 2, 'white')).toEqual({ square: 'b1', textLight: false });
  });
  it('pretas embaixo: coluna h e linha 8, cores invertidas em relação às brancas', () => {
    expect(coordLabel('rank', 1, 'black')).toEqual({ square: 'h1', textLight: false });
    expect(coordLabel('file', 1, 'black')).toEqual({ square: 'a8', textLight: false });
    expect(coordLabel('file', 2, 'black')).toEqual({ square: 'b8', textLight: true });
  });
  it('sempre contrasta: texto claro só em casa escura', () => {
    for (const o of ['white', 'black'] as const)
      for (const k of ['rank', 'file'] as const)
        for (let n = 1; n <= 8; n++) { const c = coordLabel(k, n, o); expect(c.textLight).toBe(!isLightSquare(c.square)); }
  });
});

describe('lista de temas e peças', () => {
  it('tem os temas novos liberados desde o início, com ids únicos', () => {
    const ids = BOARDS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['classica', 'torneio', 'gelo', 'noite', 'marmore']) expect(ids).toContain(id);
    for (const id of ['classica', 'torneio', 'gelo', 'noite']) expect(FREE_BOARDS).toContain(id);
  });
  it('conjuntos de peças originais vêm liberados', () => {
    const orig = PIECE_SETS.filter((p) => p.licenca === 'Original' && !p.id.startsWith('bx-')).map((p) => p.id);
    expect(orig).toEqual(['lume', 'cristal', 'rubi', 'ouro', 'neon', 'pixel', 'contorno', 'plano', 'geada', 'brilho', 'bronze', 'entalhe', 'cine-marfim', 'cine-metal']);
    for (const id of orig) expect([...FREE_PIECES, ...LOJA_PECAS]).toContain(id);
    // os dos baús (bx-*) só liberam pelo inventário
    for (const p of PIECE_SETS.filter((x) => x.id.startsWith('bx-'))) expect(FREE_PIECES).not.toContain(p.id);
  });
});
