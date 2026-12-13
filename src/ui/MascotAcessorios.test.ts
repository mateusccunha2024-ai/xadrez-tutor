import { describe, expect, it } from 'vitest';
import { ACESSORIOS, ACESSORIOS_LOJA } from '../platform/acessorios';
import { Peca } from './MascotAcessorios';

describe('acessórios do Clever Hans', () => {
  it('todo acessório (conquista e loja) tem desenho', () => {
    for (const a of [...ACESSORIOS, ...ACESSORIOS_LOJA].filter((x) => x.slot !== 'cabelo' && x.slot !== 'roupa')) expect(Peca({ id: a.id }), a.id).not.toBeNull();
  });
  it('ids não se repetem e as medalhas exigidas não se repetem', () => {
    const ids = [...ACESSORIOS, ...ACESSORIOS_LOJA].map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ACESSORIOS.map((a) => a.medalha)).size).toBe(ACESSORIOS.length);
  });
});
