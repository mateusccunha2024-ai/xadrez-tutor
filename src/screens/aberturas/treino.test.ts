import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import dados from '../../content/aberturas/dados.json';
import { filhosDa, indexar, linhaAlvo, noDe, nomeNoCaminho, type Bruto } from '../../content/aberturas/arvore';
import { aprendida, esperados, lanceVariado, registrarLinha, vencidas } from './treino';

const ind = indexar(dados as unknown as Bruto[]);
const sic = ind.familias.get('Sicilian Defense')!;

describe('árvore de aberturas', () => {
  it('tem todas as linhas e famílias', () => {
    expect(ind.linhas.size).toBe(3865);
    expect(ind.familias.size).toBe(149);
    expect(sic.cor).toBe('b');
    expect(ind.familias.get('Italian Game')!.cor).toBe('w');
  });
  it('a linha principal é legal e termina numa variante nomeada', () => {
    const l = linhaAlvo(ind, sic, sic.base.sans);
    expect(l.sans.length).toBeGreaterThan(sic.base.sans.length);
    const j = new Chess();
    for (const s of l.sans) j.move(s);
    expect(filhosDa(l.no, sic.nome)).toEqual([]);
    expect(nomeNoCaminho(ind, l.sans)?.nome).toBe(l.nome);
  });
  it('variante escolhida é jogada exatamente', () => {
    const v = sic.linhas.find((l) => /Najdorf/.test(l.nome))!;
    expect(linhaAlvo(ind, sic, v.sans).sans).toEqual(v.sans);
  });
});

describe('bots', () => {
  it('perfeito só aceita o lance da linha', () => {
    expect(esperados(['e4', 'c5'], 1, noDe(ind, ['e4'])!, sic.nome)).toEqual(['c5']);
  });
  it('variado sorteia só lances da família e acaba no fim da árvore', () => {
    const no = noDe(ind, sic.base.sans)!;
    const vistos = new Set<string>();
    for (let r = 0; r < 1; r += 0.05) vistos.add(lanceVariado(no, sic.nome, sic.base.sans, {}, () => r)!.san);
    expect(vistos.size).toBeGreaterThan(1);
    for (const s of vistos) expect(noDe(ind, [...sic.base.sans, s])!.familias.has(sic.nome)).toBe(true);
    const fim = linhaAlvo(ind, sic, sic.base.sans);
    expect(lanceVariado(fim.no, sic.nome, fim.sans, {})).toBeNull();
  });
});

describe('repetição espaçada', () => {
  it('acerto aprende e agenda; erro volta', () => {
    let p = registrarLinha({}, 'a', true, 0);
    expect(aprendida(p, 'a')).toBe(true);
    expect(vencidas(p, 0)).toEqual([]);
    expect(vencidas(p, 3 * 864e5)).toEqual(['a']);
    p = registrarLinha(p, 'a', false, 0);
    expect(aprendida(p, 'a')).toBe(false);
  });
});
