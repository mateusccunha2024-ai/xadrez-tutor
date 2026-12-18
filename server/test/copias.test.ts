import { describe, expect, it } from 'vitest';
import { abrirBauSkin, bausDe } from '../src/economia/baus';
import { inventarioAjustar, type EcoCampos } from '../src/economia/carteira';
import { CHAVE_ECONOMIA, PADRAO, validarEconomia } from '../src/economia/catalogo';
import {
  copiasDoCorpo, darCopia, extrasDe, guardarCopia, livresDe, MAX_COPIAS_ITEM, MAX_COPIAS_TOTAL, repararCopias, tirarCopias, totalDe,
} from '../src/economia/copias';
import { MOEDAS_REPETIDO, SKINS } from '../src/economia/skins';
import { desmancharItem } from '../src/economia/vitrine';
import { handle, jsonRes, mkDeps, mkEnvOnline, type MemKV } from './helpers';

const LIGADA = { ativa: true, maxPorItem: 20 };
const comum = SKINS.find((s) => s.r === 'comum')!;
const epico = SKINS.find((s) => s.r === 'epico')!;
/** O sorteio com rnd()=0 sempre dá o primeiro item Comum. */
const comBaus = (n: number, c: EcoCampos = {}): EcoCampos => { bausDe(c).madeira = n; return c; };

describe('cópias: funções puras', () => {
  it('repetido de baú vira cópia extra (sem moedas) quando ligado; desligado, vira moedas como antes', () => {
    const c = comBaus(3);
    expect(abrirBauSkin(c, 'madeira', () => 0, 1, LIGADA)).toMatchObject({ ok: true, repetido: false, copia: false, moedas: 0 });
    expect(abrirBauSkin(c, 'madeira', () => 0, 2, LIGADA)).toMatchObject({ ok: true, repetido: true, copia: true, moedas: 0 });
    expect(c.inventario).toEqual([comum.id]);
    expect(c.copias).toEqual({ [comum.id]: 1 });
    expect(c.moedas ?? 0).toBe(0);
    expect(bausDe(c).log[0]).toMatchObject({ item: comum.id, repetido: true, copia: true, moedas: 0 });
    expect(abrirBauSkin(c, 'madeira', () => 0, 3, { ativa: false, maxPorItem: 20 })).toMatchObject({ repetido: true, copia: false, moedas: MOEDAS_REPETIDO.comum });
    expect(c.copias).toEqual({ [comum.id]: 1 });
    expect(c.moedas).toBe(MOEDAS_REPETIDO.comum);
  });

  it('passou do teto por item ou do teto total: o repetido volta a virar moedas', () => {
    const c = comBaus(4);
    for (let i = 0; i < 3; i++) abrirBauSkin(c, 'madeira', () => 0, i, { ativa: true, maxPorItem: 2 });
    expect(extrasDe(c, comum.id)).toBe(2);
    expect(abrirBauSkin(c, 'madeira', () => 0, 9, { ativa: true, maxPorItem: 2 })).toMatchObject({ copia: false, moedas: MOEDAS_REPETIDO.comum });
    const cheio: EcoCampos = { inventario: [comum.id, epico.id], copias: { [epico.id]: MAX_COPIAS_TOTAL } };
    expect(guardarCopia(cheio, comum.id, MAX_COPIAS_ITEM)).toBe(false);
    expect(guardarCopia({ inventario: [comum.id] }, comum.id, 1000)).toBe(true);
    const muito: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: MAX_COPIAS_ITEM } };
    expect(guardarCopia(muito, comum.id, 1000)).toBe(false);
    expect(guardarCopia({}, comum.id, 20)).toBe(false); // sem a primeira cópia não há extra
  });

  it('tirar cópias: extras saem primeiro, a presa nunca sai, tudo ou nada', () => {
    const c: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: 2 }, vinculados: [comum.id] };
    expect(totalDe(c, comum.id)).toBe(3);
    expect(livresDe(c, comum.id)).toBe(2);
    expect(tirarCopias(c, comum.id, 3)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(c.copias).toEqual({ [comum.id]: 2 });
    expect(tirarCopias(c, comum.id, 2)).toEqual({ ok: true });
    expect(c.copias).toBeUndefined();
    expect(c.inventario).toEqual([comum.id]);
    expect(tirarCopias(c, comum.id, 1)).toMatchObject({ ok: false, codigo: 'item_preso' });
    for (const q of [0, -1, 1.5, NaN, Infinity, MAX_COPIAS_ITEM + 2]) expect(tirarCopias(c, comum.id, q)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
    expect(tirarCopias(c, epico.id, 1)).toMatchObject({ ok: false, codigo: 'nao_tem' });
    const livre: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: 1 } };
    expect(tirarCopias(livre, comum.id, 3)).toMatchObject({ ok: false, codigo: 'nao_tem' });
    expect(tirarCopias(livre, comum.id, 2)).toEqual({ ok: true });
    expect(livre.inventario).toEqual([]);
    expect(livre.copias).toBeUndefined();
  });

  it('dar cópia (base do mercado): primeira vai ao inventário, as outras viram extras', () => {
    const c: EcoCampos = {};
    expect(darCopia(c, epico.id)).toEqual({ ok: true });
    expect(darCopia(c, epico.id)).toEqual({ ok: true });
    expect(c.inventario).toEqual([epico.id]);
    expect(extrasDe(c, epico.id)).toBe(1);
    expect(darCopia(c, epico.id, 1)).toMatchObject({ ok: false, codigo: 'copias_cheias' });
  });

  it('desmanche de várias cópias paga cada uma pela raridade, num lançamento só', () => {
    const c: EcoCampos = { inventario: [epico.id], copias: { [epico.id]: 3 }, vinculados: [epico.id] };
    expect(desmancharItem(c, epico.id, 1, 3)).toEqual({ ok: true, saldo: 3 * MOEDAS_REPETIDO.epico, moedas: 3 * MOEDAS_REPETIDO.epico, moedasGanhas: 3 * MOEDAS_REPETIDO.epico, qtd: 3 });
    expect(c.historicoMoedas).toHaveLength(1);
    expect(c.inventario).toEqual([epico.id]);
    expect(desmancharItem(c, epico.id, 2)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(c.moedas).toBe(3 * MOEDAS_REPETIDO.epico);
    expect(desmancharItem(c, epico.id, 2, 0)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
  });

  it('ADM: item dado fica preso; item tirado leva as cópias e a trava; item que já era da conta não vira preso', () => {
    const c: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: 2 } };
    inventarioAjustar(c, comum.id, true);
    expect(c.vinculados).toBeUndefined();
    inventarioAjustar(c, epico.id, true);
    expect(c.vinculados).toEqual([epico.id]);
    inventarioAjustar(c, comum.id, false);
    expect(c.copias).toBeUndefined();
    inventarioAjustar(c, epico.id, false);
    expect(c.vinculados).toBeUndefined();
    expect(c.inventario).toEqual([]);
  });

  it('conta antiga e valores estranhos: nada se perde e nada quebra', () => {
    const antiga: EcoCampos = { inventario: [comum.id, epico.id], moedas: 50 };
    expect(repararCopias(antiga)).toBe(false);
    expect(totalDe(antiga, comum.id)).toBe(1);
    const torta = { inventario: [comum.id], copias: { [comum.id]: 2.7, [epico.id]: 3, x: -1, y: NaN, z: Infinity } } as unknown as EcoCampos;
    expect(repararCopias(torta)).toBe(true);
    expect(torta.copias).toEqual({ [comum.id]: 2 });
    const vazia = { inventario: [], copias: { [comum.id]: 'a' } } as unknown as EcoCampos;
    repararCopias(vazia);
    expect(vazia.copias).toBeUndefined();
  });

  it('configuração do ADM: valida e o corpo estranho desliga', () => {
    expect(PADRAO.copias).toEqual({ ativa: true, maxPorItem: 20 });
    expect(validarEconomia({ copias: { ativa: false, maxPorItem: 5 } })).toMatchObject({ ok: true, economia: { copias: { ativa: false, maxPorItem: 5 } } });
    for (const v of [{ ativa: true, maxPorItem: 0 }, { ativa: true, maxPorItem: 100 }, { ativa: true, maxPorItem: 1.5 }, { ativa: 'sim', maxPorItem: 5 }, null]) {
      expect(validarEconomia({ copias: v }).ok).toBe(false);
    }
    expect(copiasDoCorpo(undefined)).toEqual({ ativa: false, maxPorItem: 0 });
    expect(copiasDoCorpo({ ativa: true, maxPorItem: 1e9 })).toEqual({ ativa: true, maxPorItem: MAX_COPIAS_ITEM });
    expect(copiasDoCorpo({ ativa: true, maxPorItem: '5' })).toEqual({ ativa: false, maxPorItem: 0 });
  });
});

const NOW = Date.UTC(2026, 11, 17, 13);
async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  m.t.now = NOW;
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.8.0.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const r = await req('POST', '/online/conta', { apelido });
    expect(r.status).toBe(201);
    return r.j as { id: string; token: string };
  };
  const eco = (id: string, rota: string, body: unknown) => m.contas.get(id).fetch(`https://conta/eco/${rota}`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json()) as Promise<any>;
  /** Conta com a coleção inteira (dada pelo ADM, então presa): todo baú dá repetido. */
  const comTudo = async (apelido: string) => {
    const a = await conta(apelido);
    for (const s of SKINS) await eco(a.id, 'inventario', { itemId: s.id });
    return a;
  };
  return { ...m, req, conta, eco, comTudo };
}

describe('cópias: rotas', () => {
  it('baú repetido vira cópia; a carteira mostra as cópias; desmanchar tira a extra e deixa a presa', async () => {
    const s = await setup();
    const a = await s.comTudo('Davi_D');
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 1 });
    const r = (await s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token)).j;
    expect(r).toMatchObject({ repetido: true, copia: true, moedas: 0, saldo: 0, copias: { [r.item]: 1 } });
    const cart = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(cart.copias).toEqual({ [r.item]: 1 });
    const v = MOEDAS_REPETIDO[SKINS.find((x) => x.id === r.item)!.r];
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: r.item, qtd: 2 }, a.token)).j.codigo).toBe('item_preso');
    const d = await s.req('POST', '/online/colecao/desmanchar', { itemId: r.item }, a.token);
    expect(d).toMatchObject({ status: 200, j: { qtd: 1, moedas: v, saldo: v, copias: {} } });
    expect(d.j.inventario).toContain(r.item);
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: r.item }, a.token)).j.codigo).toBe('item_preso');
  });

  it('quantidade inválida no desmanche recusa sem mudar nada', async () => {
    const s = await setup();
    const a = await s.conta('Eva_E');
    for (const qtd of [0, -1, 1.5, 101, '2', null]) {
      expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: comum.id, qtd }, a.token)).status).toBe(400);
    }
  });

  it('ADM desliga as cópias: repetido volta a virar moedas', async () => {
    const s = await setup();
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ copias: { ativa: false, maxPorItem: 20 } }));
    const a = await s.comTudo('Fabi_F');
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 2 });
    const r = (await s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token)).j;
    expect(r).toMatchObject({ repetido: true, copia: false, copias: {} });
    expect(r.moedas).toBeGreaterThan(0);
    expect(r.saldo).toBe(r.moedas);
  });

  it('abrir vários de uma vez: 3, 10 ou todos num pedido só; para quando o estoque acaba', async () => {
    const s = await setup();
    const a = await s.conta('Hugo_H');
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 10 });
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 2 });
    const tres = (await s.req('POST', '/online/baus/abrir', { bau: 'madeira', qtd: 3 }, a.token)).j;
    expect(tres.aberturas).toHaveLength(3);
    expect(tres.item).toBe(tres.aberturas[0].item); // apps antigos leem o primeiro
    expect(tres.baus.madeira).toBe(9);
    for (const x of tres.aberturas) expect(x).toMatchObject({ item: expect.any(String), raridade: expect.any(String), repetido: expect.any(Boolean) });
    // pediu 99 (Todos) com 9 no estoque: abre os 9
    const todos = (await s.req('POST', '/online/baus/abrir', { bau: 'madeira', qtd: 99 }, a.token)).j;
    expect(todos.aberturas).toHaveLength(9);
    expect(todos.baus.madeira).toBe(0);
    const cart = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    const itens = (cart.inventario as string[]).length + Object.values((cart.copias ?? {}) as Record<string, number>).reduce((t, n) => t + n, 0);
    expect(itens + Math.sign(cart.moedas)).toBeGreaterThanOrEqual(1);
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'madeira', qtd: 3 }, a.token))).toMatchObject({ status: 409, j: { codigo: 'sem_bau' } });
    for (const qtd of [0, 100, 2.5, '3', null]) expect((await s.req('POST', '/online/baus/abrir', { bau: 'madeira', qtd }, a.token)).status).toBe(400);
  });

  it('aberturas em paralelo: cada baú vira exatamente uma cópia', async () => {
    const s = await setup();
    const a = await s.comTudo('Gil_G');
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 10 });
    const rs = await Promise.all(Array.from({ length: 12 }, () => s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token)));
    const ok = rs.filter((x) => x.status === 200);
    expect(ok).toHaveLength(10);
    expect(rs.filter((x) => x.status === 409).every((x) => x.j.codigo === 'sem_bau')).toBe(true);
    const cart = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(Object.values(cart.copias as Record<string, number>).reduce((t, n) => t + n, 0)).toBe(10);
    expect(cart.moedas).toBe(0);
  });
});
