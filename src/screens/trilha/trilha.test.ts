import { describe, expect, it } from 'vitest';
import { avisoEntreguesNovo, faltaParaProximo, resumoEntregas, textoEntregues, textoFim, textoPremio } from './trilha';
import { SKINS } from '../../../server/src/economia/skins';

describe('trilha: textos', () => {
  it('nomeia cada prêmio', () => {
    expect(textoPremio({ tipo: 'gold', qtd: 1200 })).toBe('1.200 Gold');
    expect(textoPremio({ tipo: 'fragmentos', qtd: 20 })).toBe('20 Fragmentos');
    expect(textoPremio({ tipo: 'bau', bau: 'mestre' })).toBe('Baú do Grande Mestre');
    expect(textoPremio({ tipo: 'ficha', qtd: 1 })).toBe('1 ficha de troca');
    const raro = SKINS.find((s) => s.r === 'raro')!;
    expect(textoPremio({ tipo: 'item', raridade: 'raro' }, raro.id)).toBe(`Item raro: ${raro.nome}`);
  });
  it('resume uma coleta, com item repetido', () => {
    const raro = SKINS.find((s) => s.r === 'raro')!;
    expect(resumoEntregas([{ degrau: 1, premio: { tipo: 'gold', qtd: 30 } }])).toBe('Você pegou 30 Gold.');
    expect(resumoEntregas([
      { degrau: 1, premio: { tipo: 'gold', qtd: 30 } },
      { degrau: 2, premio: { tipo: 'bau', bau: 'madeira' } },
      { degrau: 12, premio: { tipo: 'item', raridade: 'raro' }, item: raro.id, repetido: true, copia: true },
    ])).toBe(`Você pegou 30 Gold, Baú de Madeira e Item raro: ${raro.nome} (repetido, virou cópia extra).`);
    expect(resumoEntregas([])).toBe('');
  });
  it('quanto falta para o próximo degrau', () => {
    expect(faltaParaProximo({ xp: 250, xpPorDegrau: 100, total: 20, degrau: 2 })).toEqual({ degrau: 3, faltam: 50, noDegrau: 50 });
    expect(faltaParaProximo({ xp: 2000, xpPorDegrau: 100, total: 20, degrau: 20 })).toBeNull();
  });
  it('fim da semana em data de Brasília', () => {
    expect(textoFim('2026-12-21T03:00:00.000Z')).toContain('segunda-feira, 21/12, à 0h');
    expect(textoFim('x')).toContain('toda segunda-feira');
  });
});

describe('trilha: aviso da virada da semana', () => {
  it('usa singular para um prêmio e plural para vários', () => {
    expect(textoEntregues(1)).toBe('O prêmio da semana passada que ficou sem pegar já foi para a sua conta.');
    expect(textoEntregues(3)).toBe('Os 3 prêmios da semana passada que ficaram sem pegar já foram para a sua conta.');
  });
  it('mostra uma vez por semana', () => {
    expect(avisoEntreguesNovo('2026-12-14', null)).toBe(true);
    expect(avisoEntreguesNovo('2026-12-14', '2026-12-14')).toBe(false);
    expect(avisoEntreguesNovo('2026-12-21', '2026-12-14')).toBe(true);
  });
});
