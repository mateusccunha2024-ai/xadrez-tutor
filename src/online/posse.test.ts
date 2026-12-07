import { describe, it, expect } from 'vitest';
import { POSSE_KEY, guardarPosse, inventarioLocal, lerPosse, saldoLocal, temaEfetivo, temaLiberado } from './posse';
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
