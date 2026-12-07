import { describe, expect, it } from 'vitest';
import { BOTS_LIGA, FAIXAS, idLiga, liberadoAte, vencidosLiga } from './liga';
import { personalidadePorId } from './personalities';

describe('Liga de Bots', () => {
  it('100 bots com força crescente, ids únicos e resolvidos pelo jogo', () => {
    expect(BOTS_LIGA).toHaveLength(100);
    expect(new Set(BOTS_LIGA.map((b) => b.id)).size).toBe(100);
    for (let i = 1; i < 100; i++) expect(BOTS_LIGA[i].rating).toBeGreaterThanOrEqual(BOTS_LIGA[i - 1].rating);
    expect(BOTS_LIGA[0].rating).toBe(100);
    expect(BOTS_LIGA[99]).toMatchObject({ nome: 'Bobby Mega Blaster', skill: 20, tolerancia: 0, distracao: 0 });
    expect(FAIXAS[0].desc).toMatch(/cavalo/);
    expect(personalidadePorId(idLiga(42))?.nome).toBe(BOTS_LIGA[41].nome);
  });
  it('progressão: vencer libera o próximo', () => {
    expect(liberadoAte(new Set())).toBe(1);
    const v = vencidosLiga(['bot-liga-001', 'bot-liga-002', 'bot-coruja', 'stockfish-3']);
    expect([...v]).toEqual([1, 2]);
    expect(liberadoAte(v)).toBe(3);
  });
});
