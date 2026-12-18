import { describe, expect, it } from 'vitest';
import { abrirBauSkin, abrirVariosBaus, bausDe, comprarBau, contarVitoriaBau, darGratis, moedasGanhas, premiarLiga, sortearRaridade } from '../src/economia/baus';
import { abrirBau, creditar, creditarCompra, debitar, type EcoCampos } from '../src/economia/carteira';
import { BAUS, GARANTIA_EPICO, MOEDAS_REPETIDO, RARIDADES_SKIN, SKINS, TIPOS_BAU, skinPorId } from '../src/economia/skins';

/** PRNG fixo (mulberry32) para a distribuição ser repetível. */
const prng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};
const comBaus = (n: number): EcoCampos => { const c: EcoCampos = {}; bausDe(c).madeira = n; return c; };

describe('catálogo de skins', () => {
  it('50+ itens, ids únicos e válidos, 20/14/10/5/3 por raridade; chances somam 100%', () => {
    expect(SKINS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length);
    for (const s of SKINS) expect(s.id).toMatch(/^[a-z0-9][a-z0-9_-]{0,39}$/);
    expect(RARIDADES_SKIN.map((r) => SKINS.filter((s) => !s.col && s.r === r).length)).toEqual([20, 14, 10, 5, 3]);
    for (const col of new Set(SKINS.flatMap((s) => (s.col ? [s.col] : [])))) {
      const itens = SKINS.filter((s) => s.col === col);
      expect(RARIDADES_SKIN.map((r) => itens.filter((s) => s.r === r).length), col).toEqual([9, 7, 5, 3, 1]);
      for (const s of itens) {
        expect(s.saiba?.length, s.id).toBeGreaterThan(20);
        expect(s.nome, s.id).not.toMatch(/\b(fischer|spassky|kasparov|karpov|carlsen|capablanca|alekhine|lasker|steinitz|morphy|anderssen|philidor|botvinnik|tal\b|nimzo|réti|deep|blue|ibm)\b/i);
      }
    }
    for (const t of TIPOS_BAU) expect(Object.values(BAUS[t].chances).reduce((a, b) => a + b, 0)).toBe(1000);
  });
});

describe('sorteio', () => {
  it('distribuição segue as chances mostradas', () => {
    const rnd = prng(7);
    const n = 200_000;
    for (const t of TIPOS_BAU) {
      const conta: Record<string, number> = {};
      for (let i = 0; i < n; i++) { const r = sortearRaridade(t, rnd()); conta[r] = (conta[r] ?? 0) + 1; }
      for (const r of RARIDADES_SKIN) expect(Math.abs((conta[r] ?? 0) / n - BAUS[t].chances[r] / 1000), `${t} ${r}`).toBeLessThan(0.004);
    }
  });

  it('garantia: depois de 10 baús sem Épico+, o próximo garante um', () => {
    const c = comBaus(30);
    const sempreComum = () => 0;
    for (let i = 0; i < GARANTIA_EPICO; i++) expect(abrirBauSkin(c, 'madeira', sempreComum, i)).toMatchObject({ ok: true, raridade: 'comum', garantido: false });
    expect(abrirBauSkin(c, 'madeira', sempreComum, 99)).toMatchObject({ ok: true, raridade: 'epico', garantido: true });
    expect(bausDe(c).semEpico).toBe(0);
    const rnd = prng(3);
    let seca = 0;
    for (let i = 0; i < 3000; i++) {
      bausDe(c).madeira = 1;
      const a = abrirBauSkin(c, 'madeira', rnd, i);
      if (!a.ok) throw new Error(a.codigo);
      seca = RARIDADES_SKIN.indexOf(a.raridade) >= 2 ? 0 : seca + 1;
      expect(seca).toBeLessThanOrEqual(GARANTIA_EPICO);
    }
  });

  it('item repetido vira moedas e não duplica no inventário', () => {
    const c = comBaus(2);
    const a = abrirBauSkin(c, 'madeira', () => 0, 1);
    const b = abrirBauSkin(c, 'madeira', () => 0, 2);
    expect(a).toMatchObject({ ok: true, repetido: false, moedas: 0 });
    expect(b).toMatchObject({ ok: true, repetido: true, moedas: MOEDAS_REPETIDO.comum });
    expect(c.inventario).toHaveLength(1);
    expect(skinPorId(c.inventario![0])?.r).toBe('comum');
    expect(c.moedas).toBe(MOEDAS_REPETIDO.comum);
    expect(abrirBauSkin(c, 'madeira', () => 0, 3)).toMatchObject({ ok: false, codigo: 'sem_bau' });
  });
});

describe('como se ganha', () => {
  it('moedas compradas não abrem baú; a loja comum gasta as compradas primeiro', () => {
    const c: EcoCampos = {};
    creditarCompra(c, 'a'.repeat(32), 1200, 'moedas_1200', 1);
    expect(comprarBau(c, 'madeira', 2)).toMatchObject({ ok: false, codigo: 'so_moedas_ganhas' });
    creditar(c, 200, 'missao', 3);
    debitar(c, 1000, 'loja:x', 4); // sai das compradas
    expect(moedasGanhas(c)).toBe(200);
    expect(comprarBau(c, 'madeira', 5)).toMatchObject({ ok: true, saldo: 250 });
    expect(moedasGanhas(c)).toBe(50);
    // conta antiga com compra, sem o campo: tudo conta como comprado
    const velha: EcoCampos = { moedas: 900, compras: ['x'] };
    expect(moedasGanhas(velha)).toBe(0);
    creditar(velha, 150, 'missao', 6);
    expect(moedasGanhas(velha)).toBe(150);
  });

  it('limite diário de grátis; dias sem jogar não tiram nada; vitórias guardadas viram baú depois', () => {
    const c: EcoCampos = {};
    contarVitoriaBau(c, 30, '2026-12-13');
    expect(bausDe(c)).toMatchObject({ madeira: 3, gratisDia: 3 });
    expect(darGratis(c, '2026-12-13')).toBe(false);
    contarVitoriaBau(c, 3, '2026-12-20');
    expect(bausDe(c).madeira).toBeGreaterThan(3);
  });

  it('a cada 7 baús diários (sem precisar ser seguido) vem um Baú Real; Liga premia a semana uma vez', () => {
    const c: EcoCampos = {};
    for (let i = 1; i <= 7; i++) abrirBau(c, `2026-12-${String(i * 3).padStart(2, '0')}`, 10, 1, i);
    expect(bausDe(c)).toMatchObject({ madeira: 7, real: 1 });
    premiarLiga(c, '2026-12-07', 150, '2026-12-14');
    premiarLiga(c, '2026-12-07', 150, '2026-12-14');
    premiarLiga(c, '2026-12-14', 150, '2026-12-14');
    expect(bausDe(c).real).toBe(2);
  });
});

describe('baús: abrir vários', () => {
  it('abre a quantidade pedida, cada um com seu sorteio, e para quando o estoque acaba', () => {
    const c = comBaus(5);
    const r = abrirVariosBaus(c, 'madeira', 3, () => 0.5, 1000);
    expect(r.ok && r.aberturas.length).toBe(3);
    expect(bausDe(c).madeira).toBe(2);
    const todos = abrirVariosBaus(c, 'madeira', 99, () => 0.5, 1000);
    expect(todos.ok && todos.aberturas.length).toBe(2);
    expect(bausDe(c).madeira).toBe(0);
    expect(abrirVariosBaus(c, 'madeira', 1, () => 0.5, 1000)).toMatchObject({ ok: false, codigo: 'sem_bau' });
    for (const q of [0, 100, 1.5]) expect(abrirVariosBaus(comBaus(5), 'madeira', q, () => 0.5, 1000)).toMatchObject({ ok: false, codigo: 'corpo_invalido' });
  });

  it('a garantia de Épico vale baú a baú dentro do lote', () => {
    const c = comBaus(30);
    const r = abrirVariosBaus(c, 'madeira', 30, () => 0, 1000); // rnd 0 = sempre Comum, menos na garantia
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.aberturas.some((a) => a.garantido)).toBe(true);
  });
});
