import { describe, expect, it } from 'vitest';
import { paralaxeDe, PARALAXE_MAX_PX, suavizar } from './paralaxe';
import { garfosDeCavalo, reiEmXeque } from './reacoes';
import { addErro, contarErros, intensidade, MAX_ERROS, registrarErro, lerErros } from './mapaCalor';

describe('parallax', () => {
  it('fica dentro do limite', () => {
    for (const [b, g] of [[180, 90], [-180, -90], [45, 0], [null, null], [NaN, Infinity]] as const) {
      const p = paralaxeDe(b, g);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(PARALAXE_MAX_PX);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(PARALAXE_MAX_PX);
    }
  });
  it('neutro em zero e proporcional', () => {
    expect(paralaxeDe(45, 0)).toEqual({ x: 0, y: 0 });
    expect(paralaxeDe(45, 15).x).toBeCloseTo(1.5);
  });
  it('suaviza em direção ao alvo', () => { expect(suavizar(0, 10, 0.5)).toBe(5); });
});

describe('reações', () => {
  it('detecta garfo rei+dama', () => {
    // cavalo branco em c7 ataca rei e8... e8, a8, a6, b5, d5, e6
    expect(garfosDeCavalo('r3k3/2N5/8/8/8/8/8/4K3 w - - 0 1')).toEqual(['c7']);
  });
  it('não é garfo com um alvo só ou só peças leves', () => {
    expect(garfosDeCavalo('4k3/2N5/8/8/8/8/8/4K3 w - - 0 1')).toEqual([]);
    expect(garfosDeCavalo('1b2b3/8/3N4/8/8/8/8/K6k w - - 0 1')).toEqual([]);
  });
  it('rei em xeque', () => {
    expect(reiEmXeque('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', true)).toBe('e8');
    expect(reiEmXeque('4k3/8/8/8/8/8/8/4K3 w - - 0 1', false)).toBeNull();
  });
});

describe('mapa de calor', () => {
  it('conta e limita', () => {
    let l: string[] = [];
    for (let i = 0; i < MAX_ERROS + 20; i++) l = addErro(l, i % 2 ? 'e4' : 'd5');
    expect(l.length).toBe(MAX_ERROS);
    expect(contarErros(['e4', 'e4', 'a1', 'zz'])).toEqual({ e4: 2, a1: 1 });
    expect(addErro(['a1'], 'x9')).toEqual(['a1']);
  });
  it('intensidade 0..1', () => {
    expect(intensidade(5, 10)).toBe(0.5);
    expect(intensidade(0, 10)).toBe(0);
    expect(intensidade(20, 10)).toBe(1);
  });
  it('registra no armazenamento', () => {
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    registrarErro('f7', kv); registrarErro('f7', kv);
    expect(lerErros(kv)).toEqual(['f7', 'f7']);
  });
});

import { fraseDoCartao, pecasDaFen } from '../platform/cartao';
describe('cartão', () => {
  it('lê peças da FEN e escolhe frase', () => {
    expect(pecasDaFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual([{ col: 4, lin: 0, p: 'k' }, { col: 4, lin: 7, p: 'K' }]);
    expect(typeof fraseDoCartao(-7)).toBe('string');
  });
});
