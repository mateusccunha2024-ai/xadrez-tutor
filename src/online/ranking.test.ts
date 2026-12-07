import { describe, expect, it } from 'vitest';
import { diasParaVirar, fraseQuaseLa, rotuloValor } from './ranking';

describe('ranking (cliente)', () => {
  it('rótulos com singular/plural e rating', () => {
    expect(rotuloValor('bots', 'semana', 1)).toBe('1 vitória');
    expect(rotuloValor('moedas', 'geral', 1500)).toBe('1.500 moedas');
    expect(rotuloValor('jogador', 'geral', 1520)).toBe('1.520 de rating');
    expect(rotuloValor('jogador', 'semana', 32)).toBe('+32 de rating');
  });
  it('quase lá', () => {
    expect(fraseQuaseLa({ cat: 'escola', periodo: 'semana', eu: { pos: 4, valor: 50, faltaParaSubir: 11 } })).toBe('Faltam 11 pontos para você subir para o 3º.');
    expect(fraseQuaseLa({ cat: 'jogador', periodo: 'semana', eu: { pos: 2, valor: 5, faltaParaSubir: 1 } })).toBe('Faltam 1 ponto de rating para você subir para o 1º.');
    expect(fraseQuaseLa({ cat: 'bots', periodo: 'geral', eu: { pos: 1, valor: 9, faltaParaSubir: null } })).toMatch(/1º lugar/);
    expect(fraseQuaseLa({ cat: 'bots', periodo: 'geral', eu: null })).toBeNull();
  });
  it('dias até a semana virar', () => {
    expect(diasParaVirar('2026-12-07', Date.parse('2026-12-07T12:00:00Z'))).toBe(7);
    expect(diasParaVirar('2026-12-07', Date.parse('2026-12-13T12:00:00Z'))).toBe(1);
  });
});
