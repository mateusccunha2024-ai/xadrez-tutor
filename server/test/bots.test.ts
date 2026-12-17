import { describe, expect, it } from 'vitest';
import { abrirBauSkin, bausDe, comprarBau, sortearRaridade } from '../src/economia/baus';
import type { EcoCampos } from '../src/economia/carteira';
import { CHAVE_ECONOMIA, PADRAO, validarEconomia } from '../src/economia/catalogo';
import { BOTS_PADRAO, botsDoCorpo, faixaDoRating, vitoriaBot } from '../src/economia/bots';
import { BAUS, RARIDADES_SKIN, TIPOS_BAU } from '../src/economia/skins';
import { handle, jsonRes, mkDeps, mkEnvOnline, type MemKV } from './helpers';

const DIA = '2026-12-17';
const T = Date.UTC(2026, 11, 17, 13);
const min = (n: number) => T + n * 60_000;

describe('baús novos', () => {
  it('quatro baús, chances somam 1000 e a ordem vai do mais simples ao mais raro', () => {
    expect(TIPOS_BAU).toEqual(['madeira', 'prata', 'real', 'mestre']);
    for (const t of TIPOS_BAU) expect(RARIDADES_SKIN.reduce((s, r) => s + BAUS[t].chances[r], 0)).toBe(1000);
    const precos = TIPOS_BAU.map((t) => BAUS[t].preco);
    expect([...precos].sort((a, b) => a - b)).toEqual(precos);
    // quanto mais caro, mais chance de Épico ou melhor
    const bons = TIPOS_BAU.map((t) => BAUS[t].chances.epico + BAUS[t].chances.mitico + BAUS[t].chances.lendario);
    expect([...bons].sort((a, b) => a - b)).toEqual(bons);
  });

  it('Grande Mestre nunca dá Comum e a garantia de Épico continua valendo', () => {
    for (let i = 0; i < 100; i++) expect(sortearRaridade('mestre', i / 100)).not.toBe('comum');
    expect(['epico', 'mitico', 'lendario']).toContain(sortearRaridade('mestre', 0, true));
  });

  it('conta antiga (só madeira e real) ganha 0 nos baús novos e abre e compra normalmente', () => {
    const c = { baus: { madeira: 1, real: 2, semEpico: 0, vitorias: 0, dia: '', gratisDia: 0, diarios: 0, log: [] } } as unknown as EcoCampos;
    expect(bausDe(c)).toMatchObject({ madeira: 1, prata: 0, real: 2, mestre: 0 });
    expect(abrirBauSkin(c, 'prata', () => 0, 1)).toMatchObject({ ok: false, codigo: 'sem_bau' });
    c.moedas = 1000;
    expect(comprarBau(c, 'mestre', 2)).toMatchObject({ ok: true, saldo: 0 });
    expect(abrirBauSkin(c, 'mestre', () => 0, 3)).toMatchObject({ ok: true });
    expect(bausDe(c).mestre).toBe(0);
    const estranho = { baus: { madeira: -3, prata: 'x', real: 1.5, mestre: null } } as unknown as EcoCampos;
    expect(bausDe(estranho)).toMatchObject({ madeira: 0, prata: 0, real: 0, mestre: 0 });
  });
});

describe('vitória contra bot: funções puras', () => {
  it('faixas pelo rating', () => {
    expect([100, 799, 800, 1399, 1400, 1999, 2000, 3200].map(faixaDoRating))
      .toEqual(['iniciante', 'iniciante', 'intermediario', 'intermediario', 'avancado', 'avancado', 'mestre', 'mestre']);
  });

  it('paga moedas pela faixa, dá o baú da faixa só na primeira vitória do dia e respeita o intervalo', () => {
    const c: EcoCampos = {};
    expect(vitoriaBot(c, 1500, BOTS_PADRAO, DIA, min(0))).toMatchObject({ ok: true, faixa: 'avancado', moedas: 15, bau: 'prata', vitoriasHoje: 1 });
    expect(vitoriaBot(c, 1500, BOTS_PADRAO, DIA, min(0.5))).toMatchObject({ ok: false, codigo: 'muito_rapido' });
    expect(vitoriaBot(c, 1500, BOTS_PADRAO, DIA, min(2))).toMatchObject({ ok: true, moedas: 15, bau: null });
    expect(vitoriaBot(c, 2400, BOTS_PADRAO, DIA, min(4))).toMatchObject({ ok: true, faixa: 'mestre', moedas: 25, bau: 'real' });
    expect(vitoriaBot(c, 600, BOTS_PADRAO, DIA, min(6))).toMatchObject({ ok: true, faixa: 'iniciante', moedas: 5, bau: null });
    expect(c.moedas).toBe(15 + 15 + 25 + 5);
    expect(bausDe(c)).toMatchObject({ prata: 1, real: 1 });
    expect(c.historicoMoedas?.[0]).toMatchObject({ motivo: 'bot:iniciante' });
  });

  it('teto do dia: depois dele, ok sem moedas nem baú; no dia seguinte volta', () => {
    const c: EcoCampos = {};
    const def = { ...BOTS_PADRAO, porDia: 2 };
    vitoriaBot(c, 900, def, DIA, min(0));
    vitoriaBot(c, 900, def, DIA, min(2));
    expect(vitoriaBot(c, 2500, def, DIA, min(4))).toMatchObject({ ok: true, moedas: 0, bau: null, limiteDia: true, vitoriasHoje: 2 });
    expect(c.moedas).toBe(20);
    expect(vitoriaBot(c, 2500, def, '2026-12-18', min(60 * 24))).toMatchObject({ ok: true, moedas: 25, bau: 'real', vitoriasHoje: 1 });
  });

  it('rating estranho é recusado sem mudar nada; config desligada não paga', () => {
    for (const r of [NaN, Infinity, -5, 0, 99, 3201, '1500', null, undefined]) {
      const c: EcoCampos = {};
      expect(vitoriaBot(c, r, BOTS_PADRAO, DIA, T)).toMatchObject({ ok: false, codigo: 'rating_invalido' });
      expect(c).toEqual({});
    }
    const c: EcoCampos = {};
    expect(vitoriaBot(c, 2500, { ...BOTS_PADRAO, ativa: false }, DIA, T)).toMatchObject({ ok: true, moedas: 0, bau: null });
    expect(c.moedas ?? 0).toBe(0);
  });

  it('configuração: o ADM valida, e o corpo estranho desliga', () => {
    expect(PADRAO.bots).toEqual(BOTS_PADRAO);
    expect(validarEconomia({ bots: { ...BOTS_PADRAO, porDia: 5, baus: { mestre: 'mestre' } } })).toMatchObject({ ok: true, economia: { bots: { porDia: 5, baus: { mestre: 'mestre' } } } });
    for (const v of [
      { ...BOTS_PADRAO, porDia: -1 }, { ...BOTS_PADRAO, moedas: { ...BOTS_PADRAO.moedas, mestre: 501 } },
      { ...BOTS_PADRAO, baus: { mestre: 'ouro' } }, { ...BOTS_PADRAO, baus: { rei: 'real' } }, { ...BOTS_PADRAO, ativa: 'sim' }, null,
    ]) expect(validarEconomia({ bots: v }).ok).toBe(false);
    expect(botsDoCorpo(undefined).ativa).toBe(false);
    expect(botsDoCorpo({ ...BOTS_PADRAO, moedas: { ...BOTS_PADRAO.moedas, iniciante: 1e9 } }).ativa).toBe(false);
    expect(botsDoCorpo({ ...BOTS_PADRAO, baus: { avancado: 'ouro', mestre: 'real' } }).baus).toEqual({ mestre: 'real' });
  });
});

async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  m.t.now = T;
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
  return { ...m, req, conta };
}

describe('vitória contra bot: rota', () => {
  it('credita moedas ganhas e o baú, e a carteira mostra os baús novos', async () => {
    const s = await setup();
    const a = await s.conta('Hugo_H');
    const r = await s.req('POST', '/online/bots/vitoria', { rating: 2100 }, a.token);
    expect(r).toMatchObject({ status: 200, j: { faixa: 'mestre', moedas: 25, bau: 'real', saldo: 25, moedasGanhas: 25, baus: { real: 1, prata: 0, mestre: 0 } } });
    expect((await s.req('POST', '/online/bots/vitoria', { rating: 2100 }, a.token)).j.codigo).toBe('muito_rapido');
    s.t.now = T + 61_000;
    expect((await s.req('POST', '/online/bots/vitoria', { rating: 2100 }, a.token)).j).toMatchObject({ moedas: 25, bau: null, saldo: 50 });
    const cart = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(cart.baus).toMatchObject({ madeira: 0, prata: 0, real: 1, mestre: 0 });
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'real' }, a.token)).status).toBe(200);
    expect((await s.req('POST', '/online/baus/abrir', { bau: 'ouro' }, a.token)).status).toBe(400);
  });

  it('pedido sem conta ou com corpo errado é recusado', async () => {
    const s = await setup();
    const a = await s.conta('Iris_I');
    expect((await s.req('POST', '/online/bots/vitoria', { rating: 1500 })).status).toBe(401);
    for (const rating of ['1500', null, 5000, -1]) expect((await s.req('POST', '/online/bots/vitoria', { rating }, a.token)).status).toBe(400);
  });

  it('ADM desliga: vitória não paga nada', async () => {
    const s = await setup();
    (s.env.KV as MemKV).m.set(CHAVE_ECONOMIA, JSON.stringify({ bots: { ...BOTS_PADRAO, ativa: false } }));
    const a = await s.conta('Joel_J');
    expect((await s.req('POST', '/online/bots/vitoria', { rating: 2500 }, a.token)).j).toMatchObject({ moedas: 0, bau: null, saldo: 0 });
  });

  it('vitórias em paralelo: o intervalo deixa passar só uma', async () => {
    const s = await setup();
    const a = await s.conta('Kai_K');
    const rs = await Promise.all(Array.from({ length: 6 }, () => s.req('POST', '/online/bots/vitoria', { rating: 1000 }, a.token)));
    expect(rs.filter((x) => x.status === 200)).toHaveLength(1);
    const cart = (await s.req('GET', '/online/carteira', undefined, a.token)).j;
    expect(cart.moedas).toBe(10);
  });
});
