import { describe, expect, it } from 'vitest';
import { PERSONALIDADES, descreverCandidatos, escolherLance, personalidadePorId } from './personalities';

const rngFixo = (v: number) => () => v;

describe('personalidades', () => {
  it('tem 6 bots com ids únicos', () => {
    expect(PERSONALIDADES).toHaveLength(6);
    expect(new Set(PERSONALIDADES.map((p) => p.id)).size).toBe(6);
    expect(personalidadePorId('rex')?.estilo).toBe('agressivo');
  });

  // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6: Qxf7# existe; posição simples para captura/xeque
  const fen = 'rnbqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';

  it('descreve captura e xeque', () => {
    const c = descreverCandidatos(fen, [{ uci: 'h5f7', scoreCp: null, mate: 1 }, { uci: 'g1f3', scoreCp: 20, mate: null }]);
    expect(c[0]).toMatchObject({ uci: 'h5f7', captura: true, xeque: true, cp: 9999 });
    expect(c[1]).toMatchObject({ captura: false, xeque: false });
  });

  it('agressivo prefere o xeque; defensivo prefere o lance seguro dentro da tolerância', () => {
    const cands = [
      { uci: 'a', cp: 50, captura: false, xeque: false, troca: false, seguro: true, peao: false },
      { uci: 'b', cp: 20, captura: true, xeque: true, troca: false, seguro: false, peao: false },
    ];
    expect(escolherLance(cands, personalidadePorId('rex')!, rngFixo(0.99))).toBe('b');
    expect(escolherLance(cands, personalidadePorId('dora')!, rngFixo(0.99))).toBe('a');
  });

  it('nunca escolhe lance fora da tolerância (sem distração)', () => {
    const cands = [
      { uci: 'a', cp: 300, captura: false, xeque: false, troca: false, seguro: true, peao: false },
      { uci: 'b', cp: -200, captura: true, xeque: true, troca: true, seguro: true, peao: true },
    ];
    expect(escolherLance(cands, personalidadePorId('nico')!, rngFixo(0.99))).toBe('a');
  });

  it('o distraído às vezes joga uma linha fraca', () => {
    const cands = [
      { uci: 'a', cp: 300, captura: false, xeque: false, troca: false, seguro: true, peao: false },
      { uci: 'b', cp: -200, captura: false, xeque: false, troca: false, seguro: true, peao: false },
    ];
    expect(escolherLance(cands, personalidadePorId('pipo')!, rngFixo(0.0))).toBe('a');
    let i = 0;
    const seq = [0.1, 0.99]; // distrai (0.1 < 0.3) e escolhe o último
    expect(escolherLance(cands, personalidadePorId('pipo')!, () => seq[i++ % 2])).toBe('b');
  });

  it('sem candidatos devolve null', () => {
    expect(escolherLance([], PERSONALIDADES[0])).toBeNull();
  });
});
