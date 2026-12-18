import { describe, expect, it } from 'vitest';
import { BRILHO, atrasoBrilho, itensNovos, lerVistosColecao, marcarVistosColecao } from './brilho';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('brilho na Coleção', () => {
  it('só épico para cima brilha, mais forte quanto mais raro', () => {
    expect([BRILHO.comum, BRILHO.raro, BRILHO.epico, BRILHO.mitico, BRILHO.lendario]).toEqual([0, 0, 1, 2, 3]);
  });
  it('atrasos variam entre 0 e 5 s', () => {
    const a = Array.from({ length: 20 }, (_, i) => atrasoBrilho(i));
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...a)).toBeLessThan(5);
    expect(new Set(a).size).toBeGreaterThan(5);
  });
});

describe('itens novos', () => {
  it('primeira visita: nada é novo', () => {
    const s = mem();
    expect(lerVistosColecao('c1', s)).toBeNull();
    expect(itensNovos(['a', 'b'], lerVistosColecao('c1', s)).size).toBe(0);
  });
  it('depois de vistos, só o que entrou é novo; cada conta tem a sua lista', () => {
    const s = mem();
    marcarVistosColecao('c1', ['a', 'b'], s);
    expect([...itensNovos(['a', 'b', 'c'], lerVistosColecao('c1', s))]).toEqual(['c']);
    expect(lerVistosColecao('c2', s)).toBeNull();
    marcarVistosColecao('c1', ['c'], s);
    expect(itensNovos(['a', 'b', 'c'], lerVistosColecao('c1', s)).size).toBe(0);
  });
});
