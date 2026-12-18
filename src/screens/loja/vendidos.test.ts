import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeuAnuncioSrv } from '../../online/economia';
import { CHAVE_VENDAS, JANELA_VENDA_MS, detalheDaVenda, goldDasVendas, lerVistas, marcarVistas, melhorRaridade, premiosDaVenda, vendasNovas } from './vendidos';

const AGORA = 1_800_000_000_000;
const a = (id: string, o: Partial<MeuAnuncioSrv> = {}): MeuAnuncioSrv => ({
  id, apelido: 'eu', itemId: 'xx', raridade: 'comum', preco: 100, expira: AGORA + 1, estado: 'vendido', liquido: 95, fimEm: AGORA - 1000, ...o,
});

describe('vendasNovas', () => {
  it('pega só os vendidos ainda não vistos, mais recentes primeiro', () => {
    const meus = [a('1', { fimEm: AGORA - 5000 }), a('2', { estado: 'ativo' }), a('3', { fimEm: AGORA - 10 }), a('4'), a('5', { estado: 'cancelado' })];
    expect(vendasNovas(meus, new Set(['4']), AGORA).map((x) => x.id)).toEqual(['3', '1']);
  });
  it('ignora vendas antigas demais, mas aceita venda sem data', () => {
    const meus = [a('v', { fimEm: AGORA - JANELA_VENDA_MS - 1 }), a('s', { fimEm: undefined })];
    expect(vendasNovas(meus, new Set(), AGORA).map((x) => x.id)).toEqual(['s']);
  });
});

describe('festa da venda', () => {
  const vs = [a('1', { raridade: 'raro', liquido: 950, preco: 1000 }), a('2', { raridade: 'epico', liquido: 190.7 }), a('3'), a('4'), a('5'), a('6')];
  it('soma o Gold líquido e acha a melhor raridade', () => {
    expect(goldDasVendas(vs)).toBe(950 + 190 + 95 * 4);
    expect(melhorRaridade(vs)).toBe('epico');
  });
  it('lista até 4 itens e resume o resto', () => {
    const p = premiosDaVenda(vs);
    expect(p[0]).toMatchObject({ tipo: 'gold', qtd: goldDasVendas(vs) });
    expect(p.filter((x) => x.tipo === 'item')).toHaveLength(5);
    expect(p[1].nota).toBe('Vendido por 1.000 Gold');
    expect(p[p.length - 1].texto).toBe('+2 itens vendidos');
  });
  it('texto para uma e para várias vendas', () => {
    expect(detalheDaVenda([vs[0]])).toMatch(/^Alguém comprou seu .+\. O Gold já está na sua conta\.$/);
    expect(detalheDaVenda(vs)).toBe('6 anúncios seus foram comprados. O Gold já está na sua conta.');
  });
});

describe('vendas vistas no aparelho', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, clear: () => m.clear() });
  });
  it('começa vazio e guarda sem repetir', () => {
    expect(lerVistas()).toBeNull();
    marcarVistas(null, ['a', 'b']);
    const v = lerVistas();
    marcarVistas(v, ['b', 'c']);
    expect(JSON.parse(localStorage.getItem(CHAVE_VENDAS) ?? '[]')).toEqual(['a', 'b', 'c']);
  });
  it('guarda no máximo 300', () => {
    marcarVistas(null, Array.from({ length: 350 }, (_, i) => `id${i}`));
    const v = lerVistas();
    expect(v?.size).toBe(300);
    expect(v?.has('id349')).toBe(true);
    expect(v?.has('id0')).toBe(false);
  });
});
