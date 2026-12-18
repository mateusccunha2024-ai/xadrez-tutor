import { describe, expect, it } from 'vitest';
import type { EcoCampos } from '../src/economia/carteira';
import { itensDaColecao, marcosDe, progressoDe, resgatarMarco } from '../src/economia/conjuntos';
import { EXCLUSIVOS, exclusivoDe, SKINS, skinPorId } from '../src/economia/skins';
import { ofertasDaRodada } from '../src/economia/vitrine';
import { PADRAO } from '../src/economia/catalogo';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

const NOW = Date.UTC(2026, 11, 18, 13);

describe('coleções com bônus', () => {
  it('3 marcos por coleção: 40%, 70% e completa (com a moldura exclusiva)', () => {
    expect(itensDaColecao('cp')).toHaveLength(25);
    expect(marcosDe('cp')).toEqual([{ qtd: 10, gold: 150, exclusivo: false }, { qtd: 18, gold: 400, exclusivo: false }, { qtd: 25, gold: 1000, exclusivo: true }]);
    expect(marcosDe('nao-existe')).toEqual([]);
  });

  it('moldura exclusiva existe, é lendária e nunca sai de baú nem da vitrine', () => {
    expect(EXCLUSIVOS).toHaveLength(8);
    expect(skinPorId(exclusivoDe('cp'))).toMatchObject({ r: 'lendario', col: 'cp', tipo: 'hans' });
    const ids = new Set(EXCLUSIVOS.map((s) => s.id));
    expect(SKINS.some((s) => ids.has(s.id))).toBe(false);
    for (let n = 0; n < 40; n++) expect(ofertasDaRodada(n, PADRAO.vitrine.precos).some((o) => ids.has(o.itemId))).toBe(false);
  });

  it('resgata na ordem, uma vez só, e só com itens suficientes', () => {
    const itens = itensDaColecao('ec');
    const c: EcoCampos = { moedas: 0, inventario: itens.slice(0, 9) };
    expect(resgatarMarco(c, 'ec', 0, NOW)).toMatchObject({ ok: false, codigo: 'colecao_incompleta' });
    c.inventario = itens.slice(0, 10);
    expect(progressoDe(c, 'ec')).toBe(10);
    expect(resgatarMarco(c, 'ec', 1, NOW)).toMatchObject({ ok: false, codigo: 'marco_fora_de_ordem' });
    expect(resgatarMarco(c, 'ec', 0, NOW)).toMatchObject({ ok: true, gold: 150, item: null, saldo: 150 });
    expect(resgatarMarco(c, 'ec', 0, NOW)).toMatchObject({ ok: false, codigo: 'ja_resgatado' });
    c.inventario = [...itens];
    expect(resgatarMarco(c, 'ec', 1, NOW)).toMatchObject({ ok: true, gold: 400 });
    const r = resgatarMarco(c, 'ec', 2, NOW);
    expect(r).toMatchObject({ ok: true, gold: 1000, item: exclusivoDe('ec'), saldo: 1550, conjuntos: { ec: 3 } });
    expect(c.inventario).toContain(exclusivoDe('ec'));
    expect(c.vinculados).toContain(exclusivoDe('ec'));
    expect(resgatarMarco(c, 'ec', 3, NOW)).toMatchObject({ ok: false });
    expect(resgatarMarco(c, 'zz', 0, NOW)).toMatchObject({ ok: false, codigo: 'corpo_invalido' });
  });

  it('rota: entrega pelo servidor e a carteira mostra os marcos', async () => {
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
    const a = (await req('POST', '/online/conta', { apelido: 'Col_A' })).j as { id: string; token: string };
    expect((await req('POST', '/online/colecao/conjunto', { col: 'hm', marco: 0 })).status).toBe(401);
    expect((await req('POST', '/online/colecao/conjunto', { col: 'hm', marco: 0 }, a.token))).toMatchObject({ status: 409, j: { codigo: 'colecao_incompleta' } });
    for (const id of itensDaColecao('hm').slice(0, 10)) await m.contas.get(a.id).fetch('https://conta/eco/inventario', { method: 'POST', body: JSON.stringify({ itemId: id }) });
    const r = await req('POST', '/online/colecao/conjunto', { col: 'hm', marco: 0, gold: 99999 }, a.token);
    expect(r).toMatchObject({ status: 200, j: { gold: 150, item: null, saldo: 150, conjuntos: { hm: 1 } } });
    expect((await req('GET', '/online/carteira', undefined, a.token)).j.conjuntos).toEqual({ hm: 1 });
    expect((await req('POST', '/online/colecao/conjunto', { col: 'HM!', marco: 0 }, a.token)).status).toBe(400);
  });
});
