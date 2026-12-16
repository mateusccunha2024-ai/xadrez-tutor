import { describe, expect, it } from 'vitest';
import { ehBrilhante, type EntradaBrilhante } from './brilhante';

// Cavalo vai para e5, onde o peão de d6 pode tomá-lo de graça.
const sac: EntradaBrilhante = { fenAntes: '6k1/8/3p4/8/8/5N2/8/6K1 w - - 0 1', uci: 'f3e5', cpLoss: 0, winAntes: 55, winDepois: 60, anterior: null };

describe('lance brilhante', () => {
  it('melhor lance que entrega uma peça é brilhante', () => expect(ehBrilhante(sac)).toBe(true));
  it('lance ruim não é', () => expect(ehBrilhante({ ...sac, cpLoss: 80 })).toBe(false));
  it('posição já ganha não conta', () => expect(ehBrilhante({ ...sac, winAntes: 95 })).toBe(false));
  it('ficar pior não conta', () => expect(ehBrilhante({ ...sac, winDepois: 30 })).toBe(false));
  it('casa segura não é sacrifício', () => expect(ehBrilhante({ ...sac, uci: 'f3d2' })).toBe(false));
  it('troca igual não é sacrifício', () => {
    expect(ehBrilhante({ ...sac, fenAntes: '6k1/8/3p4/4n3/8/5N2/8/6K1 w - - 0 1' })).toBe(false);
  });
  it('recaptura simples não conta', () => {
    const e = { ...sac, fenAntes: '6k1/8/3p4/4p3/8/5N2/8/6K1 w - - 0 1' };
    expect(ehBrilhante(e)).toBe(true); // toma um peão e entrega o cavalo: saldo 2
    expect(ehBrilhante({ ...e, anterior: { to: 'e5', captured: 'p' } as EntradaBrilhante['anterior'] })).toBe(false);
  });
  it('peão oferecido não conta', () => {
    expect(ehBrilhante({ ...sac, fenAntes: '6k1/8/3p4/8/5P2/8/8/6K1 w - - 0 1', uci: 'f4f5' })).toBe(false);
  });
});
