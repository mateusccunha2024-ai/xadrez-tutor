import { describe, expect, it } from 'vitest';
import { creditar, creditarCompra, type EcoCampos } from '../src/economia/carteira';
import { CHAVE_ECONOMIA, PADRAO, validarEconomia } from '../src/economia/catalogo';
import { MOEDAS_REPETIDO, SKINS, skinPorId } from '../src/economia/skins';
import { comprarOferta, desmancharItem, ofertaRelampago, ofertasDaRodada, raridadeDaVaga, RELAMPAGO_MS, rodadaDe, VAGA_RELAMPAGO, VAGAS } from '../src/economia/vitrine';
import { handle, jsonRes, mkDeps, mkEnvOnline, type MemKV } from './helpers';

/** 17/12/2026 às 10h de Brasília (13h UTC). */
const NOW = Date.UTC(2026, 11, 17, 13);
const precos = PADRAO.vitrine.precos;

describe('vitrine: rodadas de 12 horas', () => {
  it('troca às 00h e às 12h de Brasília', () => {
    const r = rodadaDe(NOW);
    expect(new Date(r.inicio).toISOString()).toBe('2026-12-17T03:00:00.000Z'); // 00h em Brasília
    expect(new Date(r.fim).toISOString()).toBe('2026-12-17T15:00:00.000Z'); // 12h em Brasília
    expect(rodadaDe(r.fim - 1).n).toBe(r.n);
    expect(rodadaDe(r.fim).n).toBe(r.n + 1);
    expect(rodadaDe(r.inicio).n).toBe(r.n);
    expect(rodadaDe(r.inicio - 1).n).toBe(r.n - 1);
  });

  it('6 ofertas, iguais na mesma rodada, sem item repetido, presente grátis e preço por raridade', () => {
    for (let n = 40_000; n < 40_200; n++) {
      const o = ofertasDaRodada(n, precos);
      expect(o).toHaveLength(VAGAS);
      expect(ofertasDaRodada(n, precos)).toEqual(o);
      expect(new Set(o.map((x) => x.itemId)).size).toBe(VAGAS);
      expect(o[0]).toMatchObject({ vaga: 0, raridade: 'comum', preco: 0, presente: true });
      for (const x of o) {
        const s = skinPorId(x.itemId)!;
        expect(s.r).toBe(x.raridade);
        if (!x.presente) expect(x.preco).toBe(precos[x.raridade]);
      }
      expect(['comum', 'raro']).toContain(o[1].raridade);
      expect(['epico', 'mitico']).toContain(o[4].raridade);
      expect(['epico', 'mitico', 'lendario']).toContain(o[5].raridade);
    }
    expect(ofertasDaRodada(1, precos)).not.toEqual(ofertasDaRodada(2, precos));
  });

  it('lendário aparece na vaga especial em cerca de 8% das rodadas', () => {
    let lend = 0;
    const N = 5000;
    for (let n = 0; n < N; n++) if (ofertasDaRodada(n, precos)[5].raridade === 'lendario') lend++;
    expect(lend / N).toBeGreaterThan(0.05);
    expect(lend / N).toBeLessThan(0.11);
    expect(raridadeDaVaga(5, 0)).toBe('lendario');
    expect(raridadeDaVaga(5, 999)).toBe('epico');
  });

  it('preços da vitrine vêm do ADM e são validados', () => {
    expect(validarEconomia({ vitrine: { ativa: false, precos: { comum: 50, raro: 150, epico: 400, mitico: 900, lendario: 3000 } } })).toMatchObject({ ok: true, economia: { vitrine: { ativa: false, precos: { lendario: 3000 } } } });
    for (const ruim of [{ ativa: true }, { ativa: 'sim', precos }, { ativa: true, precos: { ...precos, raro: 0 } }, { ativa: true, precos: { ...precos, epico: 1.5 } }, { ativa: true, precos: { ...precos, mitico: -1 } }, { ativa: true, precos: { ...precos, lendario: Infinity } }]) {
      expect(validarEconomia({ vitrine: ruim }).ok, JSON.stringify(ruim)).toBe(false);
    }
  });
});

describe('vitrine: compra e desmanche (funções puras)', () => {
  const comum = SKINS.find((s) => s.r === 'comum')!;
  const epico = SKINS.find((s) => s.r === 'epico')!;

  it('compra com moedas ganhas: debita e entrega; repetida recusa; sem saldo não muda nada', () => {
    const c: EcoCampos = {};
    expect(comprarOferta(c, { itemId: epico.id, preco: 800, presente: false }, 1)).toMatchObject({ ok: false, codigo: 'saldo_insuficiente' });
    expect(c.inventario).toBeUndefined();
    creditar(c, 1000, 'teste', 1);
    expect(comprarOferta(c, { itemId: epico.id, preco: 800, presente: false }, 2)).toEqual({ ok: true, saldo: 200, preso: false });
    expect(c.inventario).toEqual([epico.id]);
    expect(comprarOferta(c, { itemId: epico.id, preco: 800, presente: false }, 3)).toMatchObject({ ok: false, codigo: 'ja_tem' });
    expect(c.moedas).toBe(200);
    for (const preco of [-1, 1.5, NaN, Infinity]) expect(comprarOferta(c, { itemId: comum.id, preco, presente: false }, 4)).toMatchObject({ ok: false, codigo: 'corpo_invalido' });
  });

  it('pago com moedas da Play ou presente: item fica preso à conta e não desmancha', () => {
    const c: EcoCampos = {};
    creditarCompra(c, 'a'.repeat(32), 1000, 'moedas_1200', 1);
    expect(comprarOferta(c, { itemId: epico.id, preco: 800, presente: false }, 2)).toMatchObject({ ok: true, preso: true });
    expect(comprarOferta(c, { itemId: comum.id, preco: 0, presente: true }, 3)).toMatchObject({ ok: true, preso: true, saldo: 200 });
    expect(c.vinculados).toEqual([epico.id, comum.id]);
    expect(desmancharItem(c, epico.id, 4)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(desmancharItem(c, comum.id, 4)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(c.inventario).toEqual([epico.id, comum.id]);
  });

  it('desmanche: tira da coleção e paga moedas ganhas pela raridade', () => {
    const c: EcoCampos = { inventario: [epico.id, comum.id] };
    expect(desmancharItem(c, epico.id, 1)).toEqual({ ok: true, saldo: MOEDAS_REPETIDO.epico, moedas: MOEDAS_REPETIDO.epico, moedasGanhas: MOEDAS_REPETIDO.epico, qtd: 1 });
    expect(c.inventario).toEqual([comum.id]);
    expect(desmancharItem(c, epico.id, 2)).toMatchObject({ ok: false, codigo: 'nao_tem' });
    expect(desmancharItem(c, 'tab-oceano', 2)).toMatchObject({ ok: false, codigo: 'item_inexistente' });
    expect(c.historicoMoedas?.[0]).toMatchObject({ delta: MOEDAS_REPETIDO.epico, motivo: `desmanche:${epico.id}` });
  });
});

async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  m.t.now = NOW;
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.0.${++n % 250}` };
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
  return { ...m, req, conta, eco };
}

describe('vitrine: rotas', () => {
  it('exigem login; mostram as ofertas da rodada e quando a próxima chega', async () => {
    const s = await setup();
    for (const [m, p] of [['GET', '/online/vitrine'], ['POST', '/online/vitrine/comprar'], ['POST', '/online/colecao/desmanchar']] as const) {
      expect((await s.req(m, p, m === 'POST' ? {} : undefined)).status).toBe(401);
    }
    const a = await s.conta('Ana_A');
    const v = (await s.req('GET', '/online/vitrine', undefined, a.token)).j;
    expect(v.proximaEm).toBe('2026-12-17T15:00:00.000Z');
    expect(v.ofertas).toEqual(ofertasDaRodada(rodadaDe(NOW).n, precos));
  });

  it('compra pela vaga: presente sai de graça; preço vem do servidor; vitrine trocada recusa', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    const o = ofertasDaRodada(rodadaDe(NOW).n, precos);
    const presente = await s.req('POST', '/online/vitrine/comprar', { vaga: 0, itemId: o[0].itemId, preco: 999 }, a.token);
    expect(presente).toMatchObject({ status: 200, j: { preco: 0, saldo: 0, preso: true, vinculados: [o[0].itemId] } });
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 0, itemId: o[0].itemId }, a.token)).j.codigo).toBe('ja_tem');
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 1, itemId: o[1].itemId }, a.token))).toMatchObject({ status: 402, j: { codigo: 'saldo_insuficiente' } });
    // item certo na vaga errada, vaga fora da vitrine e corpo ruim
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 2, itemId: o[1].itemId }, a.token)).j.codigo).toBe('vitrine_mudou');
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 9, itemId: o[1].itemId }, a.token)).status).toBe(409);
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 1.5, itemId: o[1].itemId }, a.token)).status).toBe(400);
    expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 1, itemId: 'Inválido!' }, a.token)).status).toBe(400);
    await s.eco(a.id, 'creditar', { n: 5000, motivo: 'teste' });
    const r = await s.req('POST', '/online/vitrine/comprar', { vaga: 1, itemId: o[1].itemId }, a.token);
    expect(r).toMatchObject({ status: 200, j: { preco: o[1].preco, saldo: 5000 - o[1].preco, preso: false } });
    // depois das 12h a vitrine é outra: a oferta antiga não se compra mais
    s.t.now = rodadaDe(NOW).fim;
    const nova = ofertasDaRodada(rodadaDe(s.t.now).n, precos);
    if (nova[2].itemId !== o[2].itemId) expect((await s.req('POST', '/online/vitrine/comprar', { vaga: 2, itemId: o[2].itemId }, a.token)).j.codigo).toBe('vitrine_mudou');
  });

  it('oferta relâmpago: troca a cada hora, 40% mais barata e compra pela vaga própria', async () => {
    const rel = ofertaRelampago(NOW, precos)!;
    expect(rel.fim - rel.inicio).toBe(RELAMPAGO_MS);
    expect(new Date(rel.fim).toISOString()).toBe('2026-12-17T14:00:00.000Z');
    expect(['epico', 'mitico', 'lendario']).toContain(rel.raridade);
    expect(rel.preco).toBe(Math.round(precos[rel.raridade] * 0.6));
    expect(ofertasDaRodada(rodadaDe(NOW).n, precos).map((o) => o.itemId)).not.toContain(rel.itemId);
    expect(ofertaRelampago(rel.fim - 1, precos)!.itemId).toBe(rel.itemId);
    // ao longo de 2 dias a oferta muda e nunca repete a vitrine da rodada
    const ids = new Set<string>();
    for (let h = 0; h < 48; h++) {
      const t = NOW + h * RELAMPAGO_MS;
      const o = ofertaRelampago(t, precos)!;
      ids.add(o.itemId);
      expect(ofertasDaRodada(rodadaDe(t).n, precos).map((x) => x.itemId)).not.toContain(o.itemId);
    }
    expect(ids.size).toBeGreaterThan(10);

    const s = await setup();
    const a = await s.conta('Rel_A');
    const v = (await s.req('GET', '/online/vitrine', undefined, a.token)).j;
    expect(v.relampago).toMatchObject({ vaga: VAGA_RELAMPAGO, itemId: rel.itemId, preco: rel.preco, precoCheio: precos[rel.raridade], fimEm: '2026-12-17T14:00:00.000Z' });
    await s.eco(a.id, 'creditar', { n: 10_000, motivo: 'teste' });
    const r = await s.req('POST', '/online/vitrine/comprar', { vaga: VAGA_RELAMPAGO, itemId: rel.itemId, preco: 1 }, a.token);
    expect(r).toMatchObject({ status: 200, j: { preco: rel.preco, saldo: 10_000 - rel.preco } });
    // passada a hora, a oferta antiga é recusada sem cobrar
    s.t.now = rel.fim;
    const nova = ofertaRelampago(s.t.now, precos)!;
    if (nova.itemId !== rel.itemId) {
      const x = await s.req('POST', '/online/vitrine/comprar', { vaga: VAGA_RELAMPAGO, itemId: rel.itemId }, a.token);
      expect(x).toMatchObject({ status: 409, j: { codigo: 'vitrine_mudou' } });
    }
  });

  it('10 compras iguais ao mesmo tempo cobram uma vez só', async () => {
    const s = await setup();
    const a = await s.conta('Beto_B');
    const o = ofertasDaRodada(rodadaDe(NOW).n, precos)[4];
    await s.eco(a.id, 'creditar', { n: 10_000, motivo: 'teste' });
    const rs = await Promise.all(Array.from({ length: 10 }, () => s.req('POST', '/online/vitrine/comprar', { vaga: 4, itemId: o.itemId }, a.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect((await s.req('GET', '/online/carteira', undefined, a.token)).j.moedas).toBe(10_000 - o.preco);
  });

  it('vitrine fechada pelo ADM', async () => {
    const s = await setup();
    const a = await s.conta('Ana_A');
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ vitrine: { ativa: false, precos } }));
    expect((await s.req('GET', '/online/vitrine', undefined, a.token))).toMatchObject({ status: 404, j: { codigo: 'vitrine_fechada' } });
  });

  it('desmanchar: item ganho vira moedas; item preso, da Loja ou que não é seu recusa', async () => {
    const s = await setup();
    const a = await s.conta('Caio_C');
    // item ganho de verdade: sai de um baú
    await s.eco(a.id, 'baus/dar', { bau: 'madeira', qtd: 1 });
    const aberto = (await s.req('POST', '/online/baus/abrir', { bau: 'madeira' }, a.token)).j;
    const ganho = SKINS.find((x) => x.id === aberto.item)!;
    const r = await s.req('POST', '/online/colecao/desmanchar', { itemId: ganho.id }, a.token);
    expect(r).toMatchObject({ status: 200, j: { moedas: MOEDAS_REPETIDO[ganho.r], saldo: MOEDAS_REPETIDO[ganho.r], moedasGanhas: MOEDAS_REPETIDO[ganho.r], inventario: [] } });
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: ganho.id }, a.token)).j.codigo).toBe('nao_tem');
    // item dado pelo ADM fica preso à conta
    const dado = SKINS.find((x) => x.r === 'raro')!;
    await s.eco(a.id, 'inventario', { itemId: dado.id });
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: dado.id }, a.token)).j.codigo).toBe('item_preso');
    await s.eco(a.id, 'inventario', { itemId: 'tab-oceano' });
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: 'tab-oceano' }, a.token)).j.codigo).toBe('item_preso');
    const presente = ofertasDaRodada(rodadaDe(NOW).n, precos)[0];
    await s.req('POST', '/online/vitrine/comprar', { vaga: 0, itemId: presente.itemId }, a.token);
    expect((await s.req('POST', '/online/colecao/desmanchar', { itemId: presente.itemId }, a.token)).j.codigo).toBe('item_preso');
    const c = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(c.vinculados).toEqual(expect.arrayContaining([dado.id, presente.itemId]));
  });
});
