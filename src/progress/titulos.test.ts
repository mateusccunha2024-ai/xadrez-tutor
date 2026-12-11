import { describe, expect, it } from 'vitest';
import { temIcone } from '../ui/icons';
import { avaliarTitulos, novosTitulos, TITULOS, TITULOS_ADM, TITULOS_LOJA, TITULOS_BOTS, tituloPorId, type StatsTitulos } from './titulos';

const zero: StatsTitulos = {
  provas: [], provas100: 0, licoes: 0, mestre: 0, dominadas: 0, puzzles: 0, streak: 0, partidas: 0, vitorias: 0, empates: 0,
  vitoriasPretas: 0, vitoriasRapidas: 0, melhorPrecisao: 0, venceu: [], onlinePartidas: 0, onlineVitorias: 0, ratingOnline: 0,
};

describe('títulos', () => {
  it('Liga de Bots: 100 títulos "Venceu ..." à parte; vencer o bot dá o título', () => {
    expect(TITULOS_BOTS).toHaveLength(100);
    expect(TITULOS_BOTS.every((t) => t.grupo === 'Bots' && /^[a-z0-9-]{2,32}$/.test(t.id))).toBe(true);
    const st = avaliarTitulos({ ...zero, venceu: ['bot-liga-001'] });
    expect(st).toHaveLength(99);
    expect(TITULOS_BOTS[0].prog({ ...zero, venceu: ['bot-liga-001'] })).toEqual([1, 1]);
    expect(TITULOS_BOTS[1].prog({ ...zero, venceu: ['bot-liga-001'] })).toEqual([0, 1]);
  });
  it('todo título (mérito, loja e ADM) tem ícone do conjunto do app, não emoji solto', () => {
    for (const t of [...TITULOS, ...TITULOS_LOJA, ...TITULOS_ADM, ...TITULOS_BOTS]) expect(temIcone(t.icone), `${t.nome} ${t.icone}`).toBe(true);
  });
  it('são 99 de mérito, com ids e nomes únicos, começando pelo Rei', () => {
    expect(TITULOS).toHaveLength(99);
    expect(new Set(TITULOS.map((t) => t.id)).size).toBe(99);
    expect(new Set(TITULOS.map((t) => t.nome)).size).toBe(99);
    expect(TITULOS[0].nome).toBe('Rei');
    for (const t of TITULOS) expect(t.id).toMatch(/^[a-z0-9-]{2,32}$/);
  });
  it('Primeira Dama e Tirano são só do ADM: fora da lista que se ganha jogando', () => {
    expect(TITULOS_ADM.map((t) => t.nome)).toEqual(['Primeira Dama', 'Tirano', 'Lucas Demolidor', 'Destruidor De Betas']);
    for (const t of TITULOS_ADM) {
      expect(TITULOS.some((x) => x.id === t.id || x.nome === t.nome)).toBe(false);
      expect(tituloPorId(t.id)?.grupo).toBe('ADM');
    }
  });
  it('Rei vem da prova da Escola; Stockfish e bots pelas vitórias', () => {
    const s = avaliarTitulos({ ...zero, provas: [5, 6], venceu: ['sf8', 'bot-rex'] });
    const ganhos = s.filter((x) => x.ganho).map((x) => x.t.id);
    expect(ganhos).toEqual(expect.arrayContaining(['rei', 'rei-das-maquinas', 'domador-de-dinossauros']));
    expect(ganhos).not.toContain('primeira-dama');
    expect(ganhos).not.toContain('peao-de-ouro');
  });
  it('nada ganho com tudo zerado; com tudo no máximo ganha os 99 (inclusive o Imperador)', () => {
    expect(avaliarTitulos(zero).filter((x) => x.ganho)).toHaveLength(0);
    const max: StatsTitulos = {
      provas: [1, 2, 3, 4, 5, 6, 7, 8], provas100: 9, licoes: 999, mestre: 99, dominadas: 999, puzzles: 9999, streak: 999, partidas: 999, vitorias: 999,
      empates: 99, vitoriasPretas: 99, vitoriasRapidas: 99, melhorPrecisao: 100,
      venceu: ['sf1', 'sf2', 'sf3', 'sf4', 'sf5', 'sf6', 'sf7', 'sf8', 'bot-pipo', 'bot-dora', 'bot-rex', 'bot-lia', 'bot-nico', 'bot-vera', 'maia1100', 'maia1500', 'maia1900'],
      onlinePartidas: 999, onlineVitorias: 999, ratingOnline: 3000,
    };
    expect(avaliarTitulos(max).filter((x) => x.ganho)).toHaveLength(99);
    expect(tituloPorId('imperador-do-metchess')?.raridade).toBe('mitico');
  });
  it('aviso de título novo: a 1ª vez só marca; depois avisa só os novos', () => {
    const mem = new Map<string, string>();
    const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(novosTitulos(avaliarTitulos({ ...zero, puzzles: 1 }), s)).toEqual([]);
    expect(novosTitulos(avaliarTitulos({ ...zero, puzzles: 10 }), s).map((t) => t.id)).toEqual(['cacador-de-taticas']);
  });
});
