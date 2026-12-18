import { describe, it, expect } from 'vitest';
import { POSSE_KEY, goldEstimado, guardarPosse, inventarioLocal, lerPosse, saldoLocal, saldosLocais, temaEfetivo, temaLiberado } from './posse';
import { unlockedBoards, unlockedPieces } from '../ui/collection';
import { THEMES } from '../ui/themes';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('posse de temas', () => {
  it('tema grátis é sempre liberado; tema de loja só depois de comprar', () => {
    expect(temaLiberado('escuro', [])).toBe(true);
    expect(temaLiberado('neon', [])).toBe(false);
    expect(temaLiberado('neon', ['tema-neon'])).toBe(true);
    expect(temaLiberado('neon', ['tema-aurora'])).toBe(false);
    expect(temaLiberado('nao-existe', ['tema-nao-existe'])).toBe(false);
  });
  it('tema efetivo cai no padrão quando o de loja não é seu', () => {
    expect(temaEfetivo('sakura', [])).toBe('escuro');
    expect(temaEfetivo('sakura', ['tema-sakura'])).toBe('sakura');
    expect(temaEfetivo('claro', [])).toBe('claro');
  });
  it('todo tema de loja tem item `tema-<id>` próprio', () => {
    for (const t of THEMES.filter((x) => x.acesso === 'loja')) expect(temaLiberado(t.id, [`tema-${t.id}`])).toBe(true);
  });
});

describe('cópia local da carteira', () => {
  it('guarda por conta; outra conta (ou sem conta) não enxerga', () => {
    const s = mem();
    guardarPosse({ moedas: 50, inventario: ['tema-neon'] }, s, 'ana', false);
    expect(inventarioLocal(s, 'ana')).toEqual(['tema-neon']);
    expect(saldoLocal(s, 'ana')).toBe(50);
    expect(lerPosse(s, 'beto')).toBeNull();
    expect(inventarioLocal(s, null)).toEqual([]);
  });
  it('atualizar só o saldo preserva o inventário (e vice-versa)', () => {
    const s = mem();
    guardarPosse({ moedas: 10, inventario: ['acc-capa'] }, s, 'ana', false);
    guardarPosse({ moedas: 99 }, s, 'ana', false);
    expect(lerPosse(s, 'ana')).toMatchObject({ moedas: 99, inventario: ['acc-capa'] });
    guardarPosse({ inventario: [] }, s, 'ana', false);
    expect(lerPosse(s, 'ana')).toMatchObject({ moedas: 99, inventario: [] });
  });
  it('Gold vem do servidor quando ele manda; o resto são Fragmentos', () => {
    const s = mem();
    guardarPosse({ moedas: 300, moedasGanhas: 120 }, s, 'ana', false);
    expect(saldosLocais(s, 'ana')).toEqual({ gold: 120, fragmentos: 180 });
    guardarPosse({ moedas: 300, moedasGanhas: 999 }, s, 'ana', false); // nunca mais Gold que o saldo
    expect(saldosLocais(s, 'ana')).toEqual({ gold: 300, fragmentos: 0 });
    guardarPosse({ moedas: 50, moedasGanhas: -5 }, s, 'ana', false);
    expect(saldosLocais(s, 'ana')).toEqual({ gold: 0, fragmentos: 50 });
  });
  it('sem o Gold do servidor: gasto sai dos Fragmentos primeiro, ganho entra como Gold', () => {
    expect(goldEstimado({ moedas: 300, gold: 100 }, 250)).toBe(100); // 50 de 200 Fragmentos
    expect(goldEstimado({ moedas: 300, gold: 100 }, 50)).toBe(50); // Fragmentos acabam, o resto sai do Gold
    expect(goldEstimado({ moedas: 300, gold: 100 }, 340)).toBe(140);
    const s = mem();
    guardarPosse({ moedas: 300, moedasGanhas: 100 }, s, 'ana', false);
    guardarPosse({ moedas: 250 }, s, 'ana', false);
    expect(saldosLocais(s, 'ana')).toEqual({ gold: 100, fragmentos: 150 });
  });
  it('cópia antiga sem Gold conta tudo como Gold até o servidor responder', () => {
    const s = mem();
    s.setItem(POSSE_KEY, JSON.stringify({ conta: 'ana', moedas: 80, inventario: [] }));
    expect(saldosLocais(s, 'ana')).toEqual({ gold: 80, fragmentos: 0 });
  });
  it('JSON estragado vira sem posse', () => {
    const s = mem();
    s.setItem(POSSE_KEY, 'x{');
    expect(lerPosse(s, 'ana')).toBeNull();
  });
});

describe('tabuleiros e peças comprados', () => {
  it('compra libera só o que a Loja vende; grátis continua grátis', () => {
    expect(unlockedBoards([], []).includes('oceano')).toBe(false);
    expect(unlockedBoards([], ['tab-oceano']).includes('oceano')).toBe(true);
    expect(unlockedBoards([], ['tab-classica']).includes('classica')).toBe(true); // grátis de qualquer jeito
    expect(unlockedBoards([], ['tab-ardosia']).includes('ardosia')).toBe(false); // ardósia não está à venda
    expect(unlockedPieces([], ['pecas-fantasy']).includes('fantasy')).toBe(true);
    expect(unlockedPieces([], []).includes('fantasy')).toBe(false);
  });
  it('por mérito continua valendo sem comprar', () => {
    expect(unlockedBoards(['board:oceano'], []).includes('oceano')).toBe(true);
  });
});
