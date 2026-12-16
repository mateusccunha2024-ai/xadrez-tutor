import { describe, expect, it } from 'vitest';
import { lerGiroAuto, navegar, pecasGiradas, posicaoEm, salvarGiroAuto } from './navLances';

describe('navegação de lances', () => {
  it('volta, avança e respeita os limites', () => {
    expect(navegar(null, 5, 'voltar')).toBe(4);
    expect(navegar(4, 5, 'voltar')).toBe(3);
    expect(navegar(0, 5, 'voltar')).toBe(0);
    expect(navegar(3, 5, 'inicio')).toBe(0);
    expect(navegar(3, 5, 'fim')).toBeNull();
  });
  it('chegar na última posição volta ao vivo', () => {
    expect(navegar(4, 5, 'avancar')).toBeNull();
    expect(navegar(null, 5, 'avancar')).toBeNull();
    expect(navegar(null, 0, 'voltar')).toBeNull();
  });
  it('monta a posição de qualquer lance', () => {
    const u = ['e2e4', 'e7e5', 'g1f3'];
    expect(posicaoEm(u, 0).fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(posicaoEm(u, 0).lastMove).toBeUndefined();
    expect(posicaoEm(u, 2).lastMove).toEqual(['e7', 'e5']);
    expect(posicaoEm(['f2f3', 'e7e5', 'g2g4', 'd8h4'], 4).check).toBe(true);
  });
});

describe('giro presencial', () => {
  const o = { auto: true, manual: false, orientacao: 'white' as const };
  it('gira só na vez de quem está do outro lado', () => {
    expect(pecasGiradas({ ...o, vez: 'w' })).toBe(false);
    expect(pecasGiradas({ ...o, vez: 'b' })).toBe(true);
    expect(pecasGiradas({ ...o, orientacao: 'black', vez: 'w' })).toBe(true);
  });
  it('desligado não gira; o botão inverte', () => {
    expect(pecasGiradas({ ...o, auto: false, vez: 'b' })).toBe(false);
    expect(pecasGiradas({ ...o, auto: false, manual: true, vez: 'b' })).toBe(true);
    expect(pecasGiradas({ ...o, manual: true, vez: 'b' })).toBe(false);
  });
  it('a escolha fica salva (ligado por padrão)', () => {
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(lerGiroAuto(kv)).toBe(true);
    salvarGiroAuto(kv, false);
    expect(lerGiroAuto(kv)).toBe(false);
  });
});
