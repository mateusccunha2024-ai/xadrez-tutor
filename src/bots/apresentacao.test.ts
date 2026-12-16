import { describe, expect, it } from 'vitest';
import { NIVEIS, combinaComBusca, filtrarBots, forcaEmBarras, nivelDoRating, type CategoriaBot } from './apresentacao';

const b = (nome: string, rating: number, categoria: CategoriaBot = 'liga') => ({ nome, rating, categoria });

describe('níveis e força', () => {
  it('cobrem todos os ratings, de 100 a 3200, sem buracos nem sobreposição', () => {
    for (let r = 100; r <= 3200; r += 10) expect(NIVEIS.filter((n) => r >= n.min && r <= n.max)).toHaveLength(1);
    expect(nivelDoRating(100)).toBe('iniciante');
    expect(nivelDoRating(899)).toBe('iniciante');
    expect(nivelDoRating(900)).toBe('intermediario');
    expect(nivelDoRating(1500)).toBe('avancado');
    expect(nivelDoRating(2200)).toBe('mestre');
    expect(nivelDoRating(3200)).toBe('mestre');
  });
  it('barrinhas de força sobem com o rating (1 a 5)', () => {
    let ant = 1;
    for (let r = 100; r <= 3200; r += 50) { const p = forcaEmBarras(r); expect(p).toBeGreaterThanOrEqual(ant); ant = p; }
    expect(forcaEmBarras(100)).toBe(1);
    expect(forcaEmBarras(3200)).toBe(5);
  });
});

describe('busca e filtros', () => {
  const lista = [b('Pipo', 600, 'personalidades'), b('Dora', 1000, 'personalidades'), b('Zazá', 380), b('Mestre Sombra', 3170), b('Stockfish 3', 900, 'stockfish'), b('Maia 1500', 1500, 'maia'), b('Vera', 1900, 'personalidades')];
  const f = (o: Partial<{ busca: string; nivel: ReturnType<typeof nivelDoRating> | null; categoria: CategoriaBot | null }>) => filtrarBots(lista, { busca: '', nivel: null, categoria: null, ...o }).map((x) => x.nome);

  it('sem filtro devolve tudo', () => expect(f({})).toHaveLength(lista.length));
  it('busca por nome ignora maiúsculas e acentos', () => {
    expect(f({ busca: 'zaza' })).toEqual(['Zazá']);
    expect(f({ busca: 'DORA' })).toEqual(['Dora']);
    expect(f({ busca: 'mestre' })).toEqual(['Mestre Sombra']);
  });
  it('busca por rating: exato, prefixo e faixa', () => {
    expect(f({ busca: '1500' })).toEqual(['Maia 1500']);
    expect(f({ busca: '19' })).toEqual(['Vera']);
    expect(f({ busca: '900-1000' })).toEqual(['Dora', 'Stockfish 3']);
    expect(f({ busca: '1000 - 900' })).toEqual(['Dora', 'Stockfish 3']);
  });
  it('filtro por nível e por categoria, combinados com a busca', () => {
    expect(f({ nivel: 'iniciante' })).toEqual(['Pipo', 'Zazá']);
    expect(f({ nivel: 'intermediario' })).toEqual(['Dora', 'Stockfish 3']);
    expect(f({ nivel: 'avancado' })).toEqual(['Maia 1500', 'Vera']);
    expect(f({ nivel: 'mestre' })).toEqual(['Mestre Sombra']);
    expect(f({ categoria: 'personalidades' })).toEqual(['Pipo', 'Dora', 'Vera']);
    expect(f({ categoria: 'personalidades', nivel: 'avancado' })).toEqual(['Vera']);
    expect(f({ categoria: 'liga', busca: 'sombra' })).toEqual(['Mestre Sombra']);
    expect(f({ busca: 'zzz' })).toEqual([]);
  });
  it('combinaComBusca: busca vazia ou só espaços combina com tudo', () => {
    expect(combinaComBusca(b('A', 100), '   ')).toBe(true);
  });
});
