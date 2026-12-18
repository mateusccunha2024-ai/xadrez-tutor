import { describe, expect, it } from 'vitest';
import type { LoteSrv } from '../../online/economia';
import { erroLance, meusLances, quandoTermina, textoMeuLance, textoMeuLote } from './lances';

const base: LoteSrv = { id: 'a', apelido: 'Ana', itemId: 'x', raridade: 'raro', inicial: 100, lance: null, minimo: 100, qtdLances: 0, fim: 0, estado: 'ativo' };

describe('leilão com lances (tela)', () => {
  it('diz quando termina sem contagem regressiva', () => {
    const now = new Date(2026, 11, 18, 10, 0).getTime();
    expect(quandoTermina(new Date(2026, 11, 18, 14, 30).getTime(), now)).toBe('hoje às 14:30');
    expect(quandoTermina(new Date(2026, 11, 19, 9, 5).getTime(), now)).toBe('amanhã às 09:05');
    expect(quandoTermina(new Date(2026, 11, 20, 10, 0).getTime(), now)).toBe('20/12 às 10:00');
  });
  it('confere o valor do lance', () => {
    expect(erroLance('', 105, 500)).toMatch(/inteiro/);
    expect(erroLance('100', 105, 500)).toMatch(/pelo menos 105/);
    expect(erroLance('600', 105, 500)).toMatch(/500 Gold/);
    expect(erroLance('105', 105, 500)).toBeNull();
  });
  it('lista meus lances com os cobertos primeiro e explica cada um', () => {
    const now = new Date(2026, 11, 18, 10, 0).getTime();
    const fim = new Date(2026, 11, 18, 20, 0).getTime();
    const ganhando = { ...base, id: 'g', situacao: 'ganhando' as const, meuLance: 120, lance: 120, fim };
    const coberto = { ...base, id: 'c', situacao: 'coberto' as const, meuLance: 120, lance: 130, fim };
    const venceu = { ...base, id: 'v', estado: 'encerrado' as const, situacao: 'venceu' as const, meuLance: 150, lance: 150 };
    const lista = meusLances({ lotes: [base, ganhando, coberto], lancesFechados: [venceu] });
    expect(lista.map((l) => l.id)).toEqual(['c', 'g', 'v']);
    expect(textoMeuLance(coberto, now)).toContain('Seu Gold já voltou');
    expect(textoMeuLance(ganhando, now)).toContain('hoje às 20:00');
    expect(textoMeuLance(venceu, now)).toContain('na sua Coleção');
    expect(textoMeuLote({ ...base, fim }, now)).toContain('Ninguém deu lance ainda');
    expect(textoMeuLote({ ...base, lance: 200, liquido: 180, fim }, now)).toContain('você recebe 180');
    expect(textoMeuLote({ ...base, estado: 'sem_lances' }, now)).toContain('voltou');
  });
});
