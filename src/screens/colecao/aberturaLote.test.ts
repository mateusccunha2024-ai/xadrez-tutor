import { describe, expect, it } from 'vitest';
import { melhorRaridade, opcoesAbrir, ordemRevelar, resumirLote, tempoItem, textoResumo, type Resultado } from './aberturaLote';

const R = (item: string, raridade: Resultado['raridade'], extra: Partial<Resultado> = {}): Resultado => ({ item, raridade, repetido: false, moedas: 0, ...extra });

describe('abertura em lote', () => {
  it('revela do mais comum ao mais raro, com o melhor por último', () => {
    const l = [R('a', 'epico'), R('b', 'comum'), R('c', 'lendario'), R('d', 'comum'), R('e', 'raro')];
    expect(ordemRevelar(l).map((x) => x.item)).toEqual(['b', 'd', 'e', 'a', 'c']);
    expect(melhorRaridade(l)).toBe('lendario');
    expect(melhorRaridade([R('x', 'comum')])).toBe('comum');
  });

  it('itens raros ficam mais tempo na tela; lotes grandes andam mais rápido', () => {
    expect(tempoItem('lendario', 50)).toBeGreaterThan(tempoItem('epico', 50));
    expect(tempoItem('comum', 30)).toBeLessThan(tempoItem('comum', 3));
  });

  it('resumo conta novos, cópias e moedas', () => {
    const r = resumirLote([R('a', 'comum'), R('b', 'raro', { repetido: true, copia: true }), R('c', 'comum', { repetido: true, moedas: 10 }), R('d', 'epico')]);
    expect(r).toMatchObject({ total: 4, novos: 2, copias: 1, moedas: 10, porRaridade: { comum: 2, raro: 1, epico: 1 } });
    expect(textoResumo(r)).toBe('4 baús: 2 itens novos, 1 cópia extra e 10 moedas.');
    expect(textoResumo(resumirLote([R('a', 'comum')]))).toBe('1 baú: 1 item novo.');
  });

  it('botões de quantidade conforme o estoque', () => {
    expect(opcoesAbrir(0)).toEqual([]);
    expect(opcoesAbrir(1).map((o) => o.qtd)).toEqual([1]);
    expect(opcoesAbrir(2).map((o) => o.qtd)).toEqual([1, 2]);
    expect(opcoesAbrir(3).map((o) => o.qtd)).toEqual([1, 3]);
    expect(opcoesAbrir(7).map((o) => o.qtd)).toEqual([1, 3, 7]);
    expect(opcoesAbrir(10).map((o) => o.qtd)).toEqual([1, 3, 10]);
    expect(opcoesAbrir(25).map((o) => o.rotulo)).toEqual(['Abrir 1', 'Abrir 3', 'Abrir 10', 'Abrir todos (25)']);
  });
});
