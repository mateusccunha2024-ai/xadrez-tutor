import { describe, expect, it } from 'vitest';
import { PERSONALIDADES, personalidadePorId } from './personalities';
import { BOTS_LIGA } from './liga';
import { forcaDoPerfil, perfilDaPersonalidade } from './forca';

describe('personalidades', () => {
  it('tem 6 bots com ids únicos, em ordem crescente de rating', () => {
    expect(PERSONALIDADES).toHaveLength(6);
    expect(new Set(PERSONALIDADES.map((p) => p.id)).size).toBe(6);
    expect(PERSONALIDADES.map((p) => p.rating)).toEqual([600, 1000, 1250, 1500, 1700, 1900]);
    expect(personalidadePorId('rex')?.estilo).toBe('agressivo');
    expect(personalidadePorId('liga-042')?.nome).toBe(BOTS_LIGA[41].nome);
    expect(personalidadePorId('nao-existe')).toBeUndefined();
  });

  it('cada perfil vira parâmetros de motor/escolha coerentes com o rating', () => {
    let ant = forcaDoPerfil(100);
    // (a tolerância não é monotônica de propósito: Rex aceita lances um pouco piores em troca de iniciativa)
    for (const p of PERSONALIDADES) {
      const f = forcaDoPerfil(p.rating, perfilDaPersonalidade(p).ajustes);
      expect(f).toMatchObject({ multiPv: p.multiPv, depth: p.depth, movetimeMs: p.movetimeMs, skill: p.skill, tolerancia: p.tolerancia, distracao: p.distracao });
      expect(f.depth).toBeGreaterThanOrEqual(ant.depth);
      ant = f;
    }
  });

  it('arquétipos: Pipo é o mais distraído e o mais raso; Vera o mais preciso; Nico o que calcula mais fundo antes dela', () => {
    const [pipo, dora, rex, lia, nico, vera] = PERSONALIDADES;
    expect(pipo.distracao).toBeGreaterThan(Math.max(dora.distracao, rex.distracao, lia.distracao, nico.distracao, vera.distracao));
    expect(pipo.depth).toBeLessThanOrEqual(2);
    expect(vera.tolerancia).toBeLessThan(Math.min(pipo.tolerancia, dora.tolerancia, rex.tolerancia, lia.tolerancia, nico.tolerancia));
    expect(nico.depth).toBeGreaterThan(Math.max(pipo.depth, dora.depth, rex.depth, lia.depth));
    // Dora: defesa e trocas; Rex: iniciativa; Lia: peões e segurança; Nico: tática
    expect(dora.pesos.seguranca).toBeGreaterThan(rex.pesos.seguranca);
    expect(dora.pesos.troca).toBeGreaterThan(rex.pesos.troca);
    expect(rex.pesos.xeque + rex.pesos.captura).toBeGreaterThan(dora.pesos.xeque + dora.pesos.captura);
    expect(lia.pesos.peao).toBeGreaterThan(rex.pesos.peao);
    expect(nico.pesos.xeque).toBeGreaterThan(lia.pesos.xeque);
    expect(pipo.pesos.seguranca).toBeLessThanOrEqual(0);
  });
});
