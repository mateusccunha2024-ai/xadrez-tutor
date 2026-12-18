import { describe, expect, it } from 'vitest';
import type { EcoCampos } from '../src/economia/carteira';
import { PADRAO } from '../src/economia/catalogo';
import { entregar, guardarOferta, receberPedido, PRECO_MAX_LEILAO, reembolsar, resolver, type MercadoRec } from '../src/economia/mercado';
import { GUARDAR_MS, Mercado, TRAVA_MS } from '../src/economia/mercado-do';
import { SKINS } from '../src/economia/skins';
import { handle, MemDO, mkDeps, mkEnvOnline, jsonRes } from './helpers';

const T = Date.UTC(2026, 11, 18, 13);
const COMUM = SKINS.find((s) => s.r === 'comum')!.id;
const OUTRO = SKINS.filter((s) => s.r === 'comum')[1].id;
const OPC = { comprasDia: 10, maxPorItem: 20, dia: '2026-12-18' };
type C = EcoCampos & { mercado?: MercadoRec };

describe('pedidos de compra: regras puras', () => {
  it('guardar a oferta tira o Gold e a taxa; repetir o passo não cobra de novo', () => {
    const c: C = { moedas: 300, inventario: [] };
    expect(guardarOferta(c, 'g:abcdef01', COMUM, 200, 5, OPC, T)).toEqual({ ok: true, repetida: false });
    expect(c.moedas).toBe(95);
    expect(c.mercado!.compras).toBe(1);
    expect(guardarOferta(c, 'g:abcdef01', COMUM, 200, 5, OPC, T)).toEqual({ ok: true, repetida: true });
    expect(c.moedas).toBe(95);
  });

  it('só Gold paga o pedido, sem saldo não muda nada, e quem não tem espaço para o item não pede', () => {
    const pagas: C = { moedas: 300, moedasPagas: 200, inventario: [] };
    expect(guardarOferta(pagas, 'g:abcdef02', COMUM, 200, 5, OPC, T)).toMatchObject({ ok: false, codigo: 'so_moedas_ganhas' });
    expect(pagas).toMatchObject({ moedas: 300, moedasPagas: 200 });
    const pobre: C = { moedas: 100, inventario: [] };
    expect(guardarOferta(pobre, 'g:abcdef03', COMUM, 200, 5, OPC, T)).toMatchObject({ ok: false, codigo: 'saldo_insuficiente' });
    expect(pobre.moedas).toBe(100);
    const cheio: C = { moedas: 1000, inventario: [COMUM], copias: { [COMUM]: 20 } };
    expect(guardarOferta(cheio, 'g:abcdef04', COMUM, 200, 5, OPC, T)).toMatchObject({ ok: false, codigo: 'ja_tem' });
    const semCopias: C = { moedas: 1000, inventario: [COMUM] };
    expect(guardarOferta(semCopias, 'g:abcdef05', COMUM, 200, 5, { ...OPC, maxPorItem: 0 }, T)).toMatchObject({ ok: false, codigo: 'ja_tem' });
    for (const preco of [0, -5, 1.5, NaN, Infinity]) expect(guardarOferta({ moedas: 1000 }, 'g:abcdef06', COMUM, preco, 5, OPC, T)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
  });

  it('entregar tira uma cópia livre e paga no mesmo passo; item preso ou em espera não sai', () => {
    const v: C = { moedas: 10, inventario: [COMUM] };
    expect(entregar(v, 'e:abcdef01:1', COMUM, 180, T)).toEqual({ ok: true, repetida: false });
    expect(v).toMatchObject({ moedas: 190, inventario: [] });
    expect(entregar(v, 'e:abcdef01:1', COMUM, 180, T)).toEqual({ ok: true, repetida: true });
    expect(entregar({ moedas: 0, inventario: [] }, 'e:abcdef02:1', COMUM, 180, T)).toMatchObject({ ok: false, codigo: 'nao_tem' });
    const preso: C = { moedas: 0, inventario: [COMUM], vinculados: [COMUM] };
    expect(entregar(preso, 'e:abcdef03:1', COMUM, 180, T)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(preso.moedas).toBe(0);
    const espera: C = { moedas: 0, inventario: [COMUM], mercado: { ops: [], espera: [{ item: COMUM, ate: T + 1000 }] } };
    expect(entregar(espera, 'e:abcdef04:1', COMUM, 180, T)).toMatchObject({ ok: false, codigo: 'item_em_espera' });
    expect(espera.inventario).toEqual([COMUM]);
  });

  it('receber o item marca a espera; reembolsar devolve o Gold uma vez; um passo fechado não passa depois', () => {
    const c: C = { moedas: 0, inventario: [] };
    expect(receberPedido(c, 'c:abcdef01', COMUM, 72, T)).toEqual({ ok: true, repetida: false, moedas: 0 });
    expect(c.inventario).toEqual([COMUM]);
    expect(c.mercado!.espera).toEqual([{ item: COMUM, ate: T + 72 * 3_600_000 }]);
    expect(reembolsar(c, 'b:abcdef02', 200, COMUM, T)).toEqual({ ok: true, repetida: false });
    expect(reembolsar(c, 'b:abcdef02', 200, COMUM, T)).toEqual({ ok: true, repetida: true });
    expect(c.moedas).toBe(200);
    expect(resolver(c, 'g:abcdef09', T)).toBe('x');
    expect(guardarOferta(c, 'g:abcdef09', COMUM, 100, 5, OPC, T)).toMatchObject({ ok: false, codigo: 'operacao_encerrada' });
  });
});

// ---------------------------------------------------------------- rotas e Durable Object

async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  m.t.now = T;
  const mercado = new MemDO((s) => new Mercado(s, m.env));
  m.env.MERCADO = mercado;
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.2.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const rec = (id: string) => m.contas.estado(id).store.get('c') as any;
  const conta = async (apelido: string, o: { moedas?: number; inventario?: string[]; email?: boolean } = {}) => {
    const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string };
    await req('POST', '/online/social/idade', { maior13: true }, c.token);
    const r = rec(c.id);
    Object.assign(r, { xp: 5000, partidas: 5, criadoEm: T - 30 * 86_400_000, moedas: o.moedas ?? 0, inventario: o.inventario ?? [] });
    if (o.email !== false) r.email = `${apelido.toLowerCase()}@exemplo.com`;
    return c;
  };
  const alarme = async () => mercado.obj<Mercado>('global').alarm();
  return { ...m, req, rec, conta, alarme, mercado };
}

describe('pedidos de compra: rotas', () => {
  it('pedir, ver, atender: o Gold guardado vai para quem entrega (menos a taxa) e o item para quem pediu', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_O', { moedas: 300 });
    const ana = await s.conta('Ana_O', { moedas: 0, inventario: [COMUM] });
    const p = await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 200 }, bia.token);
    expect(p).toMatchObject({ status: 200, j: { ok: true, pedido: { itemId: COMUM, preco: 200, liquido: 180, estado: 'ativo' }, saldo: 95 } });
    const v = (await s.req('GET', '/online/mercado', undefined, ana.token)).j;
    expect(v.pedidos).toEqual([expect.objectContaining({ id: p.j.pedido.id, apelido: 'Bia_O', preco: 200, liquido: 180 })]);
    expect(v.pedidos[0].comprador).toBeUndefined();
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j).toMatchObject({ pedidos: [], meusPedidos: [{ estado: 'ativo' }] });
    expect((await s.req('POST', '/online/mercado/atender', { pedidoId: p.j.pedido.id }, bia.token)).j.codigo).toBe('proprio_pedido');
    const a = await s.req('POST', '/online/mercado/atender', { pedidoId: p.j.pedido.id }, ana.token);
    expect(a).toMatchObject({ status: 200, j: { ok: true, saldo: 180, inventario: [] } });
    expect(s.rec(bia.id)).toMatchObject({ moedas: 95, inventario: [COMUM] });
    expect((await s.req('POST', '/online/mercado/atender', { pedidoId: p.j.pedido.id }, ana.token)).j.codigo).toBe('pedido_indisponivel');
    const depois = (await s.req('GET', '/online/mercado', undefined, bia.token)).j;
    expect(depois).toMatchObject({ meusPedidos: [{ estado: 'atendido' }], medias: { [COMUM]: { media: 200, vendas: 1 } } });
  });

  it('quem atende sem o item não recebe nada e o pedido continua aberto', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_N', { moedas: 300 });
    const caio = await s.conta('Caio_N', { moedas: 0 });
    const id = (await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 200 }, bia.token)).j.pedido.id;
    expect(await s.req('POST', '/online/mercado/atender', { pedidoId: id }, caio.token)).toMatchObject({ status: 409, j: { codigo: 'nao_tem' } });
    expect(s.rec(caio.id).moedas).toBe(0);
    expect((await s.req('GET', '/online/mercado', undefined, caio.token)).j.pedidos).toHaveLength(1);
  });

  it('dois vendedores ao mesmo tempo: só um entrega e recebe', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_D', { moedas: 300 });
    const vend = await Promise.all(['Ana_D', 'Caio_D', 'Duda_D'].map((n) => s.conta(n, { moedas: 0, inventario: [COMUM] })));
    const id = (await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 200 }, bia.token)).j.pedido.id;
    const rs = await Promise.all(vend.map((c) => s.req('POST', '/online/mercado/atender', { pedidoId: id }, c.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(vend.map((c) => s.rec(c.id).moedas).sort((x, y) => x - y)).toEqual([0, 0, 180]);
    expect(vend.map((c) => s.rec(c.id).inventario.length).sort()).toEqual([0, 1, 1]);
  });

  it('cancelar e vencer devolvem o Gold; a taxa de pedido não volta', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_C', { moedas: 600 });
    const x = (await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 200 }, bia.token)).j.pedido.id;
    await s.req('POST', '/online/mercado/pedir', { itemId: OUTRO, preco: 100 }, bia.token);
    expect(s.rec(bia.id).moedas).toBe(600 - 205 - 105);
    expect(await s.req('POST', '/online/mercado/cancelar-pedido', { pedidoId: x }, bia.token)).toMatchObject({ status: 200, j: { reembolsado: true, saldo: 490 } });
    s.t.now = T + 48 * 3_600_000;
    await s.alarme();
    expect(s.rec(bia.id).moedas).toBe(590);
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.meusPedidos.map((p: any) => p.estado).sort()).toEqual(['cancelado', 'expirado']);
    s.t.now += GUARDAR_MS + 1;
    await s.alarme();
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.meusPedidos).toEqual([]);
  });

  it('entrega que caiu no meio: o alarme pergunta à conta e termina ou reabre', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_R', { moedas: 300 });
    const ana = await s.conta('Ana_R', { moedas: 0, inventario: [COMUM] });
    const id = (await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 200 }, bia.token)).j.pedido.id;
    const obj = s.mercado.obj<any>('global');
    Object.assign(obj.pedidos.get(id), { estado: 'entregando', vendedor: ana.id, tentativa: 1, travaEm: T });
    s.t.now = T + TRAVA_MS;
    await s.alarme();
    expect(obj.pedidos.get(id).estado).toBe('ativo');
    // o passo chegou na conta de quem entrega, mas a resposta se perdeu: o alarme fecha e leva o item
    await s.contas.get(ana.id).fetch('https://conta/eco/mercado/entregar', { method: 'POST', body: JSON.stringify({ op: `e:${id}:2`, itemId: COMUM, valor: 180, mercado: PADRAO.mercado, maior13: true }) });
    Object.assign(obj.pedidos.get(id), { estado: 'entregando', vendedor: ana.id, tentativa: 2, travaEm: s.t.now });
    s.t.now += TRAVA_MS;
    await s.alarme();
    expect(obj.pedidos.get(id)).toMatchObject({ estado: 'atendido', entregue: true });
    expect(s.rec(bia.id)).toMatchObject({ moedas: 95, inventario: [COMUM] });
    expect(s.rec(ana.id)).toMatchObject({ moedas: 180, inventario: [] });
  });

  it('regras: já à venda mais barato, preço livre, pedido repetido, limite e quem pode usar', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_L', { moedas: 100, inventario: [COMUM] });
    const bia = await s.conta('Bia_L', { moedas: 5000 });
    await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 150 }, ana.token);
    expect(await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 150 }, bia.token)).toMatchObject({ status: 409, j: { codigo: 'ja_a_venda', anuncio: { preco: 150 } } });
    expect(s.rec(bia.id).moedas).toBe(5000);
    expect((await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 120 }, bia.token)).status).toBe(200);
    expect((await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 130 }, bia.token)).j.codigo).toBe('pedido_repetido');
    for (const preco of [0, 1.5, PRECO_MAX_LEILAO + 1]) expect((await s.req('POST', '/online/mercado/pedir', { itemId: OUTRO, preco }, bia.token)).j).toMatchObject({ codigo: 'preco_invalido' });
    const outros = SKINS.filter((x) => x.r === 'comum' && x.id !== COMUM).slice(0, 5);
    // 1 Gold, abaixo da faixa antiga (50 no comum), agora passa
    for (const [i, o] of outros.slice(0, 4).entries()) expect((await s.req('POST', '/online/mercado/pedir', { itemId: o.id, preco: i === 0 ? 1 : 60 }, bia.token)).status).toBe(200);
    expect(await s.req('POST', '/online/mercado/pedir', { itemId: outros[4].id, preco: 60 }, bia.token)).toMatchObject({ status: 429, j: { codigo: 'limite_pedidos' } });
    const sem = await s.conta('Sem_L', { moedas: 1000, email: false });
    expect(await s.req('POST', '/online/mercado/pedir', { itemId: OUTRO, preco: 60 }, sem.token)).toMatchObject({ status: 403, j: { codigo: 'sem_email' } });
    expect((await s.req('GET', '/online/mercado', undefined, sem.token)).j.meusPedidos).toEqual([]);
    expect((await s.req('POST', '/online/mercado/atender', { pedidoId: '../x' }, ana.token)).status).toBe(400);
    expect((await s.req('POST', '/online/mercado/pedir', { itemId: OUTRO, preco: 60 })).status).toBe(401);
  });

  it('mensagens: preço com separador de milhar e falta de Gold sem citar Fragmentos', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_M', { moedas: 100, inventario: [COMUM] });
    const bia = await s.conta('Bia_M', { moedas: 5000 });
    await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 1500 }, ana.token);
    expect((await s.req('POST', '/online/mercado/pedir', { itemId: COMUM, preco: 2000 }, bia.token)).j.erro)
      .toBe('Esse item já está à venda por 1.500 Gold. Compre o anúncio em vez de pedir.');
    const pobre = await s.conta('Pobre_M', { moedas: 10 });
    const r = await s.req('POST', '/online/mercado/pedir', { itemId: OUTRO, preco: 900 }, pobre.token);
    expect(r).toMatchObject({ status: 402, j: { codigo: 'saldo_insuficiente' } });
    expect(r.j.erro).toBe('Você não tem Gold suficiente. No Leilão só vale Gold, a moeda ganha jogando.');
  });
});
