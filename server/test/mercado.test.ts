import { describe, expect, it } from 'vitest';
import type { EcoCampos } from '../src/economia/carteira';
import { CHAVE_ECONOMIA, PADRAO, validarEconomia } from '../src/economia/catalogo';
import { devolver, liquidoDe, MERCADO_PADRAO, mercadoDoCorpo, motivoInelegivel, pagar, PRECO_MAX_LEILAO, precoLeilaoValido, receber, reservar, resolver, vendiveisDe, type Perfil } from '../src/economia/mercado';
import { GUARDAR_MS, Mercado, TRAVA_MS } from '../src/economia/mercado-do';
import { SKINS } from '../src/economia/skins';
import { DURACAO_LOTE_MS, incremento, minimoLance, novoFim, PRORROGA_MS } from '../src/economia/lances';
import { handle, jsonRes, MemDO, mkDeps, mkEnvOnline, type MemKV } from './helpers';

const T = Date.UTC(2026, 11, 17, 13);
const COMUM = SKINS.find((s) => s.r === 'comum')!.id;
const OUTRO = SKINS.filter((s) => s.r === 'comum')[1].id;
const RARO = SKINS.find((s) => s.r === 'raro')!.id;
const OPC = { comprasDia: 10, esperaH: 72, maxPorItem: 20, dia: '2026-12-17' };
const ok: Perfil = { suspenso: false, maior13: true, temEmail: true, nivel: 10, criadoEm: T - 8 * 86_400_000, partidas: 3 };

describe('mercado: regras puras', () => {
  it('quem pode usar: idade, e-mail, nível, dias de conta e partidas', () => {
    expect(motivoInelegivel(ok, MERCADO_PADRAO, T)).toBeNull();
    expect(motivoInelegivel({ ...ok, maior13: false }, MERCADO_PADRAO, T)).toBe('menor_de_13');
    expect(motivoInelegivel({ ...ok, maior13: null }, MERCADO_PADRAO, T)).toBe('idade_nao_informada');
    expect(motivoInelegivel({ ...ok, temEmail: false }, MERCADO_PADRAO, T)).toBe('sem_email');
    expect(motivoInelegivel({ ...ok, temEmail: false }, { ...MERCADO_PADRAO, exigeEmail: false }, T)).toBeNull();
    expect(motivoInelegivel({ ...ok, nivel: 2 }, MERCADO_PADRAO, T)).toBe('nivel_baixo');
    // o Leilão não pede dias de conta (escolha do Mateus); o ADM ainda pode ligar a regra
    expect(motivoInelegivel({ ...ok, criadoEm: T }, MERCADO_PADRAO, T)).toBeNull();
    expect(motivoInelegivel({ ...ok, criadoEm: T - 6 * 86_400_000 }, { ...MERCADO_PADRAO, diasMin: 7 }, T)).toBe('conta_nova');
    expect(motivoInelegivel({ ...ok, partidas: 2 }, MERCADO_PADRAO, T)).toBe('poucas_partidas');
    expect(motivoInelegivel({ ...ok, suspenso: true }, MERCADO_PADRAO, T)).toBe('conta_suspensa');
    expect(motivoInelegivel(ok, { ...MERCADO_PADRAO, ativa: false }, T)).toBe('mercado_fechado');
  });

  it('anunciar tira uma cópia livre e cobra a taxa só das moedas ganhas; repetir o passo não cobra de novo', () => {
    const c: EcoCampos = { moedas: 100, moedasPagas: 90, inventario: [COMUM], copias: { [COMUM]: 1 } };
    expect(reservar(c, 'r:aaaaaa', COMUM, 5, T)).toMatchObject({ ok: true, repetida: false });
    expect(c).toMatchObject({ moedas: 95, moedasPagas: 90, inventario: [COMUM] });
    expect(c.copias).toBeUndefined(); // saiu a extra primeiro
    expect(reservar(c, 'r:aaaaaa', COMUM, 5, T)).toMatchObject({ ok: true, repetida: true });
    expect(c.moedas).toBe(95);
    // sem moedas ganhas para a taxa: nada muda
    expect(reservar(c, 'r:bbbbbb', COMUM, 6, T)).toMatchObject({ ok: false, codigo: 'so_moedas_ganhas' });
    expect(c.inventario).toEqual([COMUM]);
    expect(reservar(c, 'r:cccccc', COMUM, 5, T)).toMatchObject({ ok: true });
    expect(c.inventario).toEqual([]);
    expect(reservar(c, 'r:dddddd', COMUM, 0, T)).toMatchObject({ ok: false, codigo: 'nao_tem' });
  });

  it('item preso, item inexistente e item comprado há pouco não vão ao mercado', () => {
    const c: EcoCampos = { moedas: 100, inventario: [COMUM], vinculados: [COMUM] };
    expect(reservar(c, 'r:aaaaaa', COMUM, 0, T)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(reservar(c, 'r:bbbbbb', 'nao-existe', 0, T)).toMatchObject({ ok: false, codigo: 'item_inexistente' });
    const d: EcoCampos = { moedas: 500 };
    expect(pagar(d, 'p:aaaaaa:1', RARO, 200, OPC, T)).toMatchObject({ ok: true });
    expect(vendiveisDe(d, RARO, T)).toBe(0);
    expect(reservar(d, 'r:cccccc', RARO, 0, T)).toMatchObject({ ok: false, codigo: 'item_em_espera' });
    expect(vendiveisDe(d, RARO, T + 72 * 3_600_000 + 1)).toBe(1);
    expect(reservar(d, 'r:cccccd', RARO, 0, T + 72 * 3_600_000 + 1)).toMatchObject({ ok: true });
  });

  it('comprar: só moedas ganhas, limite do dia, entrega a cópia e é idempotente', () => {
    const c: EcoCampos = { moedas: 300, moedasPagas: 200 };
    expect(pagar(c, 'p:aaaaaa:1', COMUM, 150, OPC, T)).toMatchObject({ ok: false, codigo: 'so_moedas_ganhas' });
    expect(c).toMatchObject({ moedas: 300, moedasPagas: 200 });
    expect(pagar(c, 'p:aaaaaa:2', COMUM, 100, OPC, T)).toMatchObject({ ok: true, repetida: false });
    expect(c).toMatchObject({ moedas: 200, moedasPagas: 200, inventario: [COMUM] });
    expect(pagar(c, 'p:aaaaaa:2', COMUM, 100, OPC, T)).toMatchObject({ ok: true, repetida: true });
    expect(c.moedas).toBe(200);
    const d: EcoCampos = { moedas: 10_000 };
    for (let i = 0; i < 2; i++) expect(pagar(d, `p:bbbbbb:${i}`, COMUM, 50, { ...OPC, comprasDia: 2 }, T).ok).toBe(true);
    expect(pagar(d, 'p:bbbbbb:9', COMUM, 50, { ...OPC, comprasDia: 2 }, T)).toMatchObject({ ok: false, codigo: 'limite_compras' });
    expect(pagar(d, 'p:bbbbbb:9', COMUM, 50, { ...OPC, comprasDia: 2, dia: '2026-12-18' }, T).ok).toBe(true);
    // cópias desligadas: quem já tem não compra outra
    expect(pagar({ moedas: 500, inventario: [COMUM] }, 'p:cccccc:1', COMUM, 50, { ...OPC, maxPorItem: 0 }, T)).toMatchObject({ ok: false, codigo: 'ja_tem' });
    expect(pagar({ moedas: 500 }, 'p:cccccc:1', COMUM, 0, OPC, T)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
    expect(pagar({ moedas: 500 }, 'p:cccccc:1', COMUM, Number.NaN, OPC, T)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
  });

  it('receber paga o líquido como moedas ganhas; devolver devolve a cópia ou o valor do desmanche', () => {
    expect(liquidoDe(1000, 10)).toBe(900);
    expect(liquidoDe(55, 10)).toBe(49); // a taxa arredonda para cima
    const v: EcoCampos = { moedas: 0 };
    expect(receber(v, 'v:aaaaaa', 900, COMUM, T)).toMatchObject({ ok: true });
    expect(receber(v, 'v:aaaaaa', 900, COMUM, T)).toMatchObject({ ok: true, repetida: true });
    expect(v.moedas).toBe(900);
    const d: EcoCampos = { moedas: 0 };
    expect(devolver(d, 'd:aaaaaa', COMUM, T)).toMatchObject({ ok: true, moedas: 0 });
    expect(d.inventario).toEqual([COMUM]);
    const cheio: EcoCampos = { moedas: 0, inventario: [COMUM], copias: { [COMUM]: 99 } };
    expect(devolver(cheio, 'd:bbbbbb', COMUM, T)).toMatchObject({ ok: true, moedas: 20 });
    expect(cheio.moedas).toBe(20);
  });

  it('resolver fecha um passo que não chegou: o pedido atrasado é recusado', () => {
    const c: EcoCampos = { moedas: 500 };
    expect(resolver(c, 'p:aaaaaa:1', T)).toBe('x');
    expect(pagar(c, 'p:aaaaaa:1', COMUM, 100, OPC, T)).toMatchObject({ ok: false, codigo: 'operacao_encerrada' });
    expect(c.moedas).toBe(500);
    expect(pagar(c, 'p:aaaaaa:2', COMUM, 100, OPC, T).ok).toBe(true);
    expect(resolver(c, 'p:aaaaaa:2', T)).toBe('pag');
  });

  it('preço livre: qualquer Gold inteiro de 1 ao limite técnico, sem faixa por raridade', () => {
    for (const p of [1, 49, 301, 15_001, PRECO_MAX_LEILAO]) expect(precoLeilaoValido(p)).toBe(true);
    for (const p of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, PRECO_MAX_LEILAO + 1, '10', null, undefined]) expect(precoLeilaoValido(p)).toBe(false);
  });

  it('configuração: padrão válido, ADM pode mudar e valores estranhos são recusados', () => {
    expect(PADRAO.mercado).toEqual(MERCADO_PADRAO);
    expect(mercadoDoCorpo(MERCADO_PADRAO)).toEqual(MERCADO_PADRAO);
    expect(mercadoDoCorpo({ ...MERCADO_PADRAO, taxaPct: 80 }).ativa).toBe(false);
    expect(mercadoDoCorpo(null).ativa).toBe(false);
    const r = validarEconomia({ mercado: { ...MERCADO_PADRAO, ativa: false, taxaPct: 15 } });
    expect(r.ok && r.economia.mercado).toMatchObject({ ativa: false, taxaPct: 15 });
    expect(validarEconomia({ mercado: { ...MERCADO_PADRAO, faixas: { ...MERCADO_PADRAO.faixas, raro: { min: 900, max: 100 } } } }).ok).toBe(false);
    expect(validarEconomia({ mercado: { ...MERCADO_PADRAO, taxaPct: -1 } }).ok).toBe(false);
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
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.1.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const rec = (id: string) => m.contas.estado(id).store.get('c') as any;
  /** Conta que já pode usar o mercado, com moedas ganhas e itens. */
  const conta = async (apelido: string, o: { moedas?: number; inventario?: string[]; copias?: Record<string, number>; email?: boolean } = {}) => {
    const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string };
    await req('POST', '/online/social/idade', { maior13: true }, c.token);
    const r = rec(c.id);
    Object.assign(r, { xp: 5000, partidas: 5, criadoEm: T - 30 * 86_400_000, moedas: o.moedas ?? 0, inventario: o.inventario ?? [], ...(o.copias ? { copias: o.copias } : {}) });
    if (o.email !== false) r.email = `${apelido.toLowerCase()}@exemplo.com`;
    return c;
  };
  const alarme = async () => mercado.obj<Mercado>('global').alarm();
  return { ...m, req, rec, conta, alarme, mercado };
}

describe('mercado: rotas', () => {
  it('anunciar, ver, comprar: o item muda de dono, o vendedor recebe o líquido e a taxa some', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_M', { moedas: 100, inventario: [COMUM] });
    const bia = await s.conta('Bia_M', { moedas: 1000 });
    const a = await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 200 }, ana.token);
    expect(a).toMatchObject({ status: 200, j: { ok: true, anuncio: { itemId: COMUM, preco: 200, estado: 'ativo', liquido: 180 }, saldo: 95, inventario: [] } });
    const v = (await s.req('GET', '/online/mercado', undefined, bia.token)).j;
    expect(v).toMatchObject({ aberto: true, podeUsar: true, motivo: null, regras: { taxaPct: 10 } });
    expect(v.anuncios).toEqual([expect.objectContaining({ id: a.j.anuncio.id, apelido: 'Ana_M', preco: 200 })]);
    expect(v.anuncios[0].vendedor).toBeUndefined();
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j).toMatchObject({ anuncios: [], meus: [{ estado: 'ativo' }] });
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: a.j.anuncio.id }, ana.token)).j.codigo).toBe('proprio_anuncio');
    const c = await s.req('POST', '/online/mercado/comprar', { anuncioId: a.j.anuncio.id }, bia.token);
    expect(c).toMatchObject({ status: 200, j: { ok: true, saldo: 800, inventario: [COMUM] } });
    expect(s.rec(ana.id)).toMatchObject({ moedas: 275 });
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: a.j.anuncio.id }, bia.token)).j.codigo).toBe('anuncio_indisponivel');
    const depois = (await s.req('GET', '/online/mercado', undefined, bia.token)).j;
    expect(depois).toMatchObject({ anuncios: [], comprasHoje: 1, medias: { [COMUM]: { media: 200, vendas: 1 } } });
  });

  it('duas compras ao mesmo tempo: só uma leva, a outra não paga nada', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_P', { moedas: 10, inventario: [COMUM] });
    const compradores = await Promise.all(['Bia_P', 'Caio_P', 'Duda_P', 'Edu_P'].map((n) => s.conta(n, { moedas: 1000 })));
    const id = (await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 100 }, ana.token)).j.anuncio.id;
    const rs = await Promise.all(compradores.map((c) => s.req('POST', '/online/mercado/comprar', { anuncioId: id }, c.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(compradores.map((c) => s.rec(c.id).moedas).sort()).toEqual([1000, 1000, 1000, 900]);
    expect(s.rec(ana.id).moedas).toBe(5 + 90);
  });

  it('cancelar e expirar devolvem o item; a taxa de anúncio não volta', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_C', { moedas: 20, inventario: [COMUM, RARO] });
    const bia = await s.conta('Bia_C', { moedas: 0 });
    const x = (await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 100 }, ana.token)).j.anuncio.id;
    const y = (await s.req('POST', '/online/mercado/anunciar', { itemId: RARO, preco: 300 }, ana.token)).j.anuncio.id;
    expect((await s.req('POST', '/online/mercado/cancelar', { anuncioId: x }, bia.token)).j.codigo).toBe('anuncio_inexistente');
    expect(await s.req('POST', '/online/mercado/cancelar', { anuncioId: x }, ana.token)).toMatchObject({ status: 200, j: { devolvido: true, inventario: [COMUM] } });
    expect(s.mercado.estado('global').alarme).toBe(T + 48 * 3_600_000);
    s.t.now = T + 48 * 3_600_000;
    await s.alarme();
    expect(s.rec(ana.id)).toMatchObject({ moedas: 10, inventario: [COMUM, RARO] });
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j.meus.map((a: any) => [a.id, a.estado]).sort()).toEqual([[x, 'cancelado'], [y, 'expirado']].sort());
    s.t.now += GUARDAR_MS + 1;
    await s.alarme();
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j.meus).toEqual([]);
    expect(s.mercado.estado('global').alarme).toBeNull();
  });

  it('venda que caiu no meio: o alarme pergunta à conta e termina ou desfaz', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_R', { moedas: 10, inventario: [COMUM] });
    const bia = await s.conta('Bia_R', { moedas: 1000 });
    const id = (await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 100 }, ana.token)).j.anuncio.id;
    const store = s.mercado.estado('global').store;
    const obj = s.mercado.obj<any>('global');
    // compra presa em "vendendo" sem o passo ter chegado na conta do comprador
    Object.assign(obj.mapa.get(id), { estado: 'vendendo', comprador: bia.id, tentativa: 1, travaEm: T });
    s.t.now = T + TRAVA_MS;
    await s.alarme();
    expect(obj.mapa.get(id).estado).toBe('ativo');
    expect(s.rec(bia.id).moedas).toBe(1000);
    // e o pedido atrasado não passa mais
    const r = await s.contas.get(bia.id).fetch('https://conta/eco/mercado/pagar', { method: 'POST', body: JSON.stringify({ op: `p:${id}:1`, itemId: COMUM, preco: 100, mercado: PADRAO.mercado, maior13: true, dia: '2026-12-17' }) });
    expect(((await r.json()) as any).codigo).toBe('operacao_encerrada');
    // agora o passo chegou mas a resposta se perdeu: o alarme fecha a venda e paga o vendedor
    await s.contas.get(bia.id).fetch('https://conta/eco/mercado/pagar', { method: 'POST', body: JSON.stringify({ op: `p:${id}:2`, itemId: COMUM, preco: 100, mercado: PADRAO.mercado, maior13: true, dia: '2026-12-17' }) });
    Object.assign(obj.mapa.get(id), { estado: 'vendendo', comprador: bia.id, tentativa: 2, travaEm: s.t.now });
    s.t.now += TRAVA_MS;
    await s.alarme();
    expect(obj.mapa.get(id)).toMatchObject({ estado: 'vendido', pagoVendedor: true });
    expect(s.rec(ana.id).moedas).toBe(5 + 90);
    expect(s.rec(bia.id)).toMatchObject({ moedas: 900, inventario: [COMUM] });
    expect(store.get(`a:${id}`)).toMatchObject({ estado: 'vendido' });
  });

  it('regras na rota: preço livre (inteiro de 1 ao limite), limite de anúncios, quem pode usar e só moedas ganhas', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_L', { moedas: 1000, inventario: [COMUM, OUTRO], copias: { [COMUM]: 9 } });
    for (const preco of [0, -5, 2.5, Number.NaN, PRECO_MAX_LEILAO + 1, '60']) {
      expect(await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco }, ana.token)).toMatchObject({ status: 400, j: { codigo: 'preco_invalido', max: PRECO_MAX_LEILAO } });
    }
    expect(s.rec(ana.id).moedas).toBe(1000);
    // sem piso nem teto por raridade: 1 Gold e um preço bem acima da faixa antiga (300 no comum) passam
    for (const preco of [1, 50_000, PRECO_MAX_LEILAO, 60, 60]) expect((await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco }, ana.token)).status).toBe(200);
    expect((await s.req('POST', '/online/mercado/anunciar', { itemId: OUTRO, preco: 60 }, ana.token))).toMatchObject({ status: 429, j: { codigo: 'limite_anuncios' } });
    const sem = await s.conta('Sem_L', { moedas: 1000, email: false });
    const v = (await s.req('GET', '/online/mercado', undefined, sem.token)).j;
    expect(v).toMatchObject({ podeUsar: false, motivo: 'sem_email' });
    expect(v.mensagem).toContain('e-mail');
    const id = v.anuncios[0].id;
    expect(await s.req('POST', '/online/mercado/comprar', { anuncioId: id }, sem.token)).toMatchObject({ status: 403, j: { codigo: 'sem_email' } });
    const pagas = await s.conta('Pagas_L', { moedas: 1000 });
    s.rec(pagas.id).moedasPagas = 1000;
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: id }, pagas.token)).j.codigo).toBe('so_moedas_ganhas');
    expect(s.rec(pagas.id).moedas).toBe(1000);
    // o anúncio voltou ao ar depois das recusas
    expect((await s.req('GET', '/online/mercado', undefined, sem.token)).j.anuncios).toHaveLength(5);
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: '../x' }, pagas.token)).status).toBe(400);
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: id })).status).toBe(401);
  });

  it('mudar preço: só o dono, só anúncio no ar; quem viu o preço antigo não é cobrado a mais', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_MP', { moedas: 100, inventario: [COMUM] });
    const bia = await s.conta('Bia_MP', { moedas: 1000 });
    const id = (await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 200 }, ana.token)).j.anuncio.id;
    // o vendedor vê o próprio anúncio em "meus" (o app mostra junto na aba Comprar)
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j.meus).toEqual([expect.objectContaining({ id, estado: 'ativo', preco: 200 })]);
    expect((await s.req('POST', '/online/mercado/mudar-preco', { anuncioId: id, preco: 150 }, bia.token)).j.codigo).toBe('anuncio_inexistente');
    for (const preco of [0, 2.5, PRECO_MAX_LEILAO + 1, '150']) {
      expect((await s.req('POST', '/online/mercado/mudar-preco', { anuncioId: id, preco }, ana.token))).toMatchObject({ status: 400, j: { codigo: 'preco_invalido' } });
    }
    expect((await s.req('POST', '/online/mercado/mudar-preco', { anuncioId: id, preco: 200 }, ana.token)).j.codigo).toBe('mesmo_preco');
    const m = await s.req('POST', '/online/mercado/mudar-preco', { anuncioId: id, preco: 300 }, ana.token);
    expect(m).toMatchObject({ status: 200, j: { ok: true, anuncio: { id, preco: 300, liquido: 270, estado: 'ativo' } } });
    expect(s.rec(ana.id).moedas).toBe(95); // mudar o preço é grátis
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.anuncios).toEqual([expect.objectContaining({ id, preco: 300 })]);
    // Bia abriu a tela com o preço antigo: nada é cobrado
    expect(await s.req('POST', '/online/mercado/comprar', { anuncioId: id, preco: 200 }, bia.token)).toMatchObject({ status: 409, j: { codigo: 'preco_mudou', anuncio: { preco: 300 } } });
    // app antigo (sem o preço) logo depois da mudança: recusado
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: id }, bia.token)).j.codigo).toBe('preco_mudou');
    expect(s.rec(bia.id).moedas).toBe(1000);
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: id, preco: 'x' }, bia.token)).status).toBe(400);
    const c = await s.req('POST', '/online/mercado/comprar', { anuncioId: id, preco: 300 }, bia.token);
    expect(c).toMatchObject({ status: 200, j: { saldo: 700, inventario: [COMUM] } });
    expect(s.rec(ana.id).moedas).toBe(95 + 270);
    expect((await s.req('POST', '/online/mercado/mudar-preco', { anuncioId: id, preco: 100 }, ana.token)).j.codigo).toBe('anuncio_indisponivel');
  });

  it('cancelar pelo vendedor devolve o item ao inventário e tira o anúncio da vitrine', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_CV', { moedas: 100, inventario: [COMUM] });
    const bia = await s.conta('Bia_CV', { moedas: 1000 });
    const id = (await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 120 }, ana.token)).j.anuncio.id;
    expect(s.rec(ana.id).inventario).toEqual([]);
    expect(await s.req('POST', '/online/mercado/cancelar', { anuncioId: id }, ana.token)).toMatchObject({ status: 200, j: { devolvido: true, inventario: [COMUM] } });
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.anuncios).toEqual([]);
    expect((await s.req('POST', '/online/mercado/comprar', { anuncioId: id, preco: 120 }, bia.token)).j.codigo).toBe('anuncio_indisponivel');
  });

  it('ADM desliga o mercado pelo catálogo; sem o Durable Object a rota responde que está fechado', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_A', { moedas: 100, inventario: [COMUM] });
    await (s.env.KV as MemKV).put(CHAVE_ECONOMIA, JSON.stringify({ mercado: { ...MERCADO_PADRAO, ativa: false } }));
    expect((await s.req('POST', '/online/mercado/anunciar', { itemId: COMUM, preco: 100 }, ana.token)).j.codigo).toBe('mercado_fechado');
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j).toMatchObject({ aberto: false, podeUsar: false, motivo: 'mercado_fechado' });
    s.env.MERCADO = undefined;
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).status).toBe(503);
  });
});

describe('leilão com lances', () => {
  it('regras puras: lance mínimo sobe 5% e lance no fim empurra o relógio', () => {
    expect(minimoLance(100)).toBe(100);
    expect(minimoLance(100, 100)).toBe(105);
    expect(minimoLance(1, 10)).toBe(11);
    expect(incremento(1)).toBe(1);
    expect(novoFim(T + 3_600_000, T)).toBe(T + 3_600_000);
    expect(novoFim(T + 60_000, T)).toBe(T + PRORROGA_MS);
  });

  it('lances: o Gold fica guardado, quem foi coberto recebe de volta e o vencedor leva o item no fim', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_L', { moedas: 20, inventario: [RARO] });
    const bia = await s.conta('Bia_L', { moedas: 1000 });
    const caio = await s.conta('Caio_L', { moedas: 1000 });
    const l = await s.req('POST', '/online/mercado/leiloar', { itemId: RARO, inicial: 100 }, ana.token);
    expect(l).toMatchObject({ status: 200, j: { ok: true, lote: { itemId: RARO, inicial: 100, lance: null, minimo: 100, estado: 'ativo', fim: T + DURACAO_LOTE_MS }, inventario: [] } });
    const id = l.j.lote.id;
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.lotes).toEqual([expect.objectContaining({ id, apelido: 'Ana_L', minimo: 100 })]);
    expect((await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 100 }, ana.token)).j.codigo).toBe('proprio_lote');
    expect((await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 99 }, bia.token)).j).toMatchObject({ codigo: 'lance_baixo', minimo: 100 });
    expect(await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 100 }, bia.token)).toMatchObject({ status: 200, j: { lote: { lance: 100, minimo: 105, situacao: 'ganhando' }, saldo: 900 } });
    expect((await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 200 }, bia.token)).j.codigo).toBe('ja_ganhando');
    expect((await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 104 }, caio.token)).j.codigo).toBe('lance_baixo');
    expect(await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 150 }, caio.token)).toMatchObject({ status: 200, j: { saldo: 850 } });
    expect(s.rec(bia.id).moedas).toBe(1000); // o Gold voltou
    expect((await s.req('GET', '/online/mercado', undefined, bia.token)).j.lotes[0]).toMatchObject({ situacao: 'coberto', meuLance: 100, lance: 150 });
    expect((await s.req('POST', '/online/mercado/cancelar-lote', { loteId: id }, ana.token)).j.codigo).toBe('lote_com_lance');
    // lance nos últimos minutos empurra o fim
    s.t.now = T + DURACAO_LOTE_MS - 60_000;
    await s.req('POST', '/online/mercado/lance', { loteId: id, valor: 200 }, bia.token);
    expect(s.rec(caio.id).moedas).toBe(1000);
    expect(s.mercado.estado('global').alarme).toBe(s.t.now + PRORROGA_MS);
    s.t.now += PRORROGA_MS;
    await s.alarme();
    expect(s.rec(bia.id)).toMatchObject({ moedas: 800, inventario: [RARO] });
    expect(s.rec(ana.id).moedas).toBe(15 + 180);
    const vb = (await s.req('GET', '/online/mercado', undefined, bia.token)).j;
    expect(vb.lotes).toEqual([]);
    expect(vb.lancesFechados).toEqual([expect.objectContaining({ id, situacao: 'venceu', estado: 'encerrado' })]);
    expect(vb.medias[RARO]).toMatchObject({ media: 200, vendas: 1 });
    expect((await s.req('GET', '/online/mercado', undefined, caio.token)).j.lancesFechados[0].situacao).toBe('perdeu');
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j.meusLotes[0]).toMatchObject({ estado: 'encerrado', liquido: 180 });
  });

  it('sem lances o item volta; sem lance dá para cancelar; lances ao mesmo tempo não cobram duas vezes', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_S', { moedas: 20, inventario: [COMUM, RARO] });
    const outros = await Promise.all(['Bia_S', 'Caio_S', 'Duda_S'].map((n) => s.conta(n, { moedas: 1000 })));
    const x = (await s.req('POST', '/online/mercado/leiloar', { itemId: COMUM, inicial: 50 }, ana.token)).j.lote.id;
    const y = (await s.req('POST', '/online/mercado/leiloar', { itemId: RARO, inicial: 50 }, ana.token)).j.lote.id;
    expect(await s.req('POST', '/online/mercado/cancelar-lote', { loteId: x }, ana.token)).toMatchObject({ status: 200, j: { devolvido: true } });
    expect(s.rec(ana.id).inventario).toEqual([COMUM]);
    const rs = await Promise.all(outros.map((c) => s.req('POST', '/online/mercado/lance', { loteId: y, valor: 60 }, c.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(outros.map((c) => s.rec(c.id).moedas).sort()).toEqual([1000, 1000, 940]);
    // um lote sem lance algum termina com o item de volta
    const z = (await s.req('POST', '/online/mercado/leiloar', { itemId: COMUM, inicial: 500 }, ana.token)).j.lote.id;
    s.t.now = T + DURACAO_LOTE_MS + 1;
    await s.alarme();
    expect(s.rec(ana.id).inventario).toEqual([COMUM]);
    expect((await s.req('GET', '/online/mercado', undefined, ana.token)).j.meusLotes.find((l: any) => l.id === z).estado).toBe('sem_lances');
  });
});
