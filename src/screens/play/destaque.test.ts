import { describe, expect, it } from 'vitest';
import { destaqueDoLance, materialEntregue } from './destaque';

// Brancas: Bxh7+ grego (bispo entregue em h7, o rei pode tomar e nada retoma).
const GREGO = 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R2QK2R w KQ - 0 8';

describe('lance brilhante', () => {
  it('mede material entregue: sacrifício conta, troca não', () => {
    expect(materialEntregue(GREGO, 'd3h7')).toBe(2); // bispo (3) menos o peão de h7 (1)
    // troca de cavalos: Nxe5? não; captura simples de peão defendido por peão: d4? usa troca de bispos em posição simples
    expect(materialEntregue('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')).toBe(0); // ganha peão livre
    expect(materialEntregue('4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')).toBe(0); // troca de peões
  });
  it('só destaca o melhor lance do motor, em posição não decidida', () => {
    const a = { fen: GREGO, best: 'd3h7', scoreCp: 150, mate: null };
    expect(destaqueDoLance(a, GREGO, 'd3h7')).toBe('brilhante');
    expect(destaqueDoLance(a, GREGO, 'c3e2')).toBeNull();
    expect(destaqueDoLance({ ...a, scoreCp: 900 }, GREGO, 'd3h7')).toBeNull();
    expect(destaqueDoLance({ ...a, fen: 'outra' }, GREGO, 'd3h7')).toBeNull();
    expect(destaqueDoLance(null, GREGO, 'd3h7')).toBeNull();
  });
  it('mate forçado: destaca uma vez, e não para mate em 1 nem quando leva mate', () => {
    const a = { fen: GREGO, best: 'd3h7', scoreCp: null, mate: 3 };
    expect(destaqueDoLance(a, GREGO, 'd3h7')).toBe('mate');
    expect(destaqueDoLance(a, GREGO, 'd3h7', true)).toBeNull();
    expect(destaqueDoLance({ ...a, mate: 1 }, GREGO, 'd3h7')).toBeNull();
    expect(destaqueDoLance({ ...a, mate: -2 }, GREGO, 'd3h7')).toBeNull();
    expect(destaqueDoLance({ ...a, mate: 8 }, GREGO, 'd3h7')).toBeNull(); // já ganho
  });
});
