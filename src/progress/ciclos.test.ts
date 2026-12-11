import { describe, expect, it } from 'vitest';
import * as C from './ciclos';

const mem = (): C.KV => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
const L = (id: string, trilha: string, lance: string, lado: 'w' | 'b' = 'w', ideias = ['a', 'b', 'c']): C.LicaoMin => ({ id, titulo: id.toUpperCase(), trilha, lado, lance: lance.split(' '), ideias });

describe('ciclos: base', () => {
  it('lerJSON tolera lixo', () => {
    const s = mem(); s.setItem('x', '{lixo');
    expect(C.lerJSON(s, 'x', 1)).toBe(1);
  });
});

describe('ciclo 2', () => {
  it('lances aprendidos contam só os do aluno em lições feitas', () => {
    const ls = [L('a', 't', 'e4 e5 Nf3 Nc6'), L('b', 't', 'e4 c5 Nf3', 'b'), L('c', 't', 'd4 d5')];
    expect(C.lancesAprendidos(ls, { a: 1, b: 3 })).toBe(3);
    expect(C.lancesAprendidos(ls, {})).toBe(0);
  });
  it('marcos de lições', () => {
    expect(C.marcoLicoes(0)).toEqual({ atual: 0, proximo: 1, faltam: 1 });
    expect(C.marcoLicoes(7)).toEqual({ atual: 5, proximo: 10, faltam: 3 });
    expect(C.marcoLicoes(120)).toEqual({ atual: 100, proximo: null, faltam: 0 });
  });
});
