import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { MAX_FILA, aplicarPreLance, casasDaFila, destinosPreLance, escreverPosicao, lerPosicao, plyDaFen, posicaoComFila, proximoPreLance, roquesComFila, roquesDaFen, type PreLance } from './premoveQueue';
import { destinos } from '../online/state';

const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('lerPosicao / escreverPosicao', () => {
  it('ida e volta mantém a posição', () => {
    expect(escreverPosicao(lerPosicao(INICIAL))).toBe(INICIAL.split(' ')[0]);
    const meio = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5';
    expect(escreverPosicao(lerPosicao(meio))).toBe(meio.split(' ')[0]);
  });
});

describe('aplicarPreLance', () => {
  it('move a peça mesmo fora da vez e captura o que estiver no destino', () => {
    const pos = aplicarPreLance(lerPosicao('4k3/8/8/3p4/8/8/8/3QK3 b - - 0 1'), { from: 'd1', to: 'd5' })!;
    expect(pos.get('d5')).toEqual({ c: 'w', r: 'q' });
    expect(pos.has('d1')).toBe(false);
  });

  it('roque leva a torre junto (dos dois lados)', () => {
    const base = lerPosicao('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');
    const curto = aplicarPreLance(base, { from: 'e1', to: 'g1' })!;
    expect(curto.get('f1')?.r).toBe('r');
    expect(curto.has('h1')).toBe(false);
    const longo = aplicarPreLance(base, { from: 'e1', to: 'c1' })!;
    expect(longo.get('d1')?.r).toBe('r');
    expect(longo.has('a1')).toBe(false);
  });

  it('peão que chega ao fim vira dama', () => {
    const pos = aplicarPreLance(lerPosicao('4k3/P7/8/8/8/8/8/4K3 b - - 0 1'), { from: 'a7', to: 'a8' })!;
    expect(pos.get('a8')).toEqual({ c: 'w', r: 'q' });
  });

  it('en passant tira o peão ao lado', () => {
    const pos = aplicarPreLance(lerPosicao('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), { from: 'e5', to: 'd6' })!;
    expect(pos.has('d5')).toBe(false);
    expect(pos.get('d6')?.r).toBe('p');
  });

  it('sem peça na origem devolve null', () => {
    expect(aplicarPreLance(lerPosicao(INICIAL), { from: 'e4', to: 'e5' })).toBeNull();
  });
});

describe('fila com a mesma peça', () => {
  it('vários pré-lances seguidos com o mesmo cavalo', () => {
    const fila: PreLance[] = [{ from: 'g1', to: 'f3' }, { from: 'f3', to: 'g5' }, { from: 'g5', to: 'f7' }];
    const pos = posicaoComFila(INICIAL, fila);
    expect(pos.get('f7')).toEqual({ c: 'w', r: 'n' });
    expect(pos.has('g1')).toBe(false);
    expect(pos.has('f3')).toBe(false);
  });

  it('destinos seguem a posição imaginária (dá para continuar com a mesma peça)', () => {
    const pos = posicaoComFila(INICIAL, [{ from: 'g1', to: 'f3' }]);
    const d = destinosPreLance(pos, 'w', 'KQkq');
    expect(d.get('f3')).toEqual(expect.arrayContaining(['g5', 'e5', 'h4', 'd4', 'g1']));
    expect(d.has('g1')).toBe(false);
  });
});

describe('destinosPreLance', () => {
  it('ignora bloqueios mas não cai em peça própria parada', () => {
    const d = destinosPreLance(lerPosicao(INICIAL), 'w', 'KQkq');
    // dama presa atrás dos peões ainda pode preparar lance para frente
    expect(d.get('d1')).toEqual(expect.arrayContaining(['d3', 'd8', 'h5', 'a4']));
    expect(d.get('d1')).not.toContain('d2');
    expect(d.get('d1')).not.toContain('e1');
  });

  it('peão: um ou dois para frente da casa inicial e capturas nas diagonais', () => {
    const d = destinosPreLance(lerPosicao(INICIAL), 'w', 'KQkq');
    expect(d.get('e2')?.sort()).toEqual(['d3', 'e3', 'e4', 'f3']);
    const p = destinosPreLance(lerPosicao(INICIAL), 'b', 'KQkq');
    expect(p.get('e7')?.sort()).toEqual(['d6', 'e5', 'e6', 'f6']);
  });

  it('roque só com direito na FEN e torre no lugar', () => {
    const pos = lerPosicao('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');
    expect(destinosPreLance(pos, 'w', 'KQkq').get('e1')).toEqual(expect.arrayContaining(['g1', 'c1']));
    expect(destinosPreLance(pos, 'w', 'kq').get('e1')).not.toContain('g1');
    expect(destinosPreLance(pos, 'w', 'kq').get('e1')).not.toContain('c1');
    const semTorre = lerPosicao('r3k2r/8/8/8/8/8/8/4K3 b KQkq - 0 1');
    expect(destinosPreLance(semTorre, 'w', 'KQkq').get('e1')).not.toContain('g1');
  });

  it('roquesDaFen', () => {
    expect(roquesDaFen(INICIAL)).toBe('KQkq');
    expect(roquesDaFen('8/8/8/8/8/8/8/4K2k w - - 0 1')).toBe('');
  });
});

describe('proximoPreLance', () => {
  it('lance legal sai e o resto espera', () => {
    const fila: PreLance[] = [{ from: 'e2', to: 'e4' }, { from: 'g1', to: 'f3' }];
    const r = proximoPreLance(fila, destinos(INICIAL));
    expect(r.lance).toEqual({ from: 'e2', to: 'e4' });
    expect(r.resto).toEqual([{ from: 'g1', to: 'f3' }]);
  });

  it('lance que ficou ilegal descarta a fila inteira', () => {
    // pretas jogaram e5; o pré-lance e4-e5 ficou bloqueado
    const c = new Chess('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
    c.move('e5');
    const r = proximoPreLance([{ from: 'e4', to: 'e5' }, { from: 'd2', to: 'd4' }], destinos(c.fen()));
    expect(r.lance).toBeNull();
    expect(r.resto).toEqual([]);
  });

  it('fila vazia ou sem lances legais', () => {
    expect(proximoPreLance([], destinos(INICIAL))).toEqual({ lance: null, resto: [] });
    expect(proximoPreLance([{ from: 'e2', to: 'e4' }], undefined)).toEqual({ lance: null, resto: [] });
  });

  it('jogando a fila inteira com respostas do adversário, cada lance sai na hora certa', () => {
    const c = new Chess();
    let fila: PreLance[] = [{ from: 'g1', to: 'f3' }, { from: 'f3', to: 'g5' }];
    c.move('e4'); c.move('e5');
    let r = proximoPreLance(fila, destinos(c.fen()));
    expect(r.lance).toEqual({ from: 'g1', to: 'f3' });
    c.move({ from: 'g1', to: 'f3' }); fila = r.resto;
    c.move('d6');
    r = proximoPreLance(fila, destinos(c.fen()));
    expect(r.lance).toEqual({ from: 'f3', to: 'g5' });
    expect(r.resto).toEqual([]);
  });
});

describe('casasDaFila', () => {
  it('marca origem e destino de cada pré-lance', () => {
    const m = casasDaFila([{ from: 'g1', to: 'f3' }, { from: 'f3', to: 'g5' }]);
    expect([...m.keys()].sort()).toEqual(['f3', 'g1', 'g5']);
    expect(m.get('g5')).toBe('xt-pre');
  });
});

describe('roquesComFila', () => {
  it('rei ou torre que se mexeu na fila perde o roque', () => {
    expect(roquesComFila('KQkq', [{ from: 'e1', to: 'e2' }])).toBe('kq');
    expect(roquesComFila('KQkq', [{ from: 'h1', to: 'h3' }])).toBe('Qkq');
    expect(roquesComFila('KQkq', [{ from: 'd1', to: 'a8' }])).toBe('KQk');
    expect(roquesComFila('KQkq', [{ from: 'g1', to: 'f3' }])).toBe('KQkq');
  });
});

describe('plyDaFen', () => {
  it('conta meio-lances e nota quando a posição volta', () => {
    expect(plyDaFen(INICIAL)).toBe(0);
    expect(plyDaFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')).toBe(1);
    expect(plyDaFen('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2')).toBe(2);
    expect(plyDaFen('8/8/8/8/8/8/8/4K2k w - -')).toBe(0);
  });
});

describe('promoção na fila', () => {
  const FEN = '4k3/P7/8/8/8/8/8/4K3 b - - 0 1';
  it('peça escolhida aparece na posição prevista e sai junto com o lance', () => {
    const l: PreLance = { from: 'a7', to: 'a8', promo: 'n' };
    expect(posicaoComFila(FEN, [l]).get('a8')).toEqual({ c: 'w', r: 'n' });
    expect(proximoPreLance([l], destinos(FEN.replace(' b ', ' w '))).lance).toEqual(l);
  });
  it('sem escolha vira dama; o teto da fila é 5', () => {
    expect(posicaoComFila(FEN, [{ from: 'a7', to: 'a8' }]).get('a8')?.r).toBe('q');
    expect(MAX_FILA).toBe(5);
  });
});
