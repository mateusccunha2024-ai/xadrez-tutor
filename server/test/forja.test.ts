import { describe, expect, it } from 'vitest';
import type { EcoCampos } from '../src/economia/carteira';
import { prenderItem } from '../src/economia/copias';
import { COPIAS_FORJA, forjarItem, raridadeAcima } from '../src/economia/forja';
import { SKINS } from '../src/economia/skins';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

const comum = SKINS.find((s) => s.r === 'comum')!;
const raros = SKINS.filter((s) => s.r === 'raro');
const lendario = SKINS.find((s) => s.r === 'lendario')!;
const tres = (id: string, extra: Partial<EcoCampos> = {}): EcoCampos => ({ inventario: [id], copias: { [id]: 2 }, ...extra });

describe('forja: funções puras', () => {
  it('raridade de cima', () => {
    expect(raridadeAcima('comum')).toBe('raro');
    expect(raridadeAcima('mitico')).toBe('lendario');
    expect(raridadeAcima('lendario')).toBeNull();
  });

  it('3 cópias de um Comum viram 1 Raro que a conta ainda não tem', () => {
    const c = tres(comum.id, { inventario: [comum.id, raros[0].id] });
    const r = forjarItem(c, comum.id, () => 0, 1);
    expect(r).toEqual({ ok: true, de: comum.id, item: raros[1].id, raridade: 'raro', novo: true });
    expect(c.inventario).toEqual([raros[0].id, raros[1].id]);
    expect(c.copias).toBeUndefined();
  });

  it('com 4 cópias, sobra 1 do item antigo', () => {
    const c: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: 3 } };
    expect(forjarItem(c, comum.id, () => 0, 1)).toMatchObject({ ok: true, item: raros[0].id });
    expect(c.inventario).toEqual([comum.id, raros[0].id]);
    expect(c.copias).toBeUndefined();
  });

  it('já tem todos os Raros: vira cópia extra de um deles', () => {
    const c = tres(comum.id, { inventario: [comum.id, ...raros.map((x) => x.id)] });
    expect(forjarItem(c, comum.id, () => 0, 1)).toMatchObject({ ok: true, item: raros[0].id, novo: false });
    expect(c.copias).toEqual({ [raros[0].id]: 1 });
  });

  it('recusa sem mudar nada: poucas cópias, item preso, Lendário e item que não existe', () => {
    const pouco: EcoCampos = { inventario: [comum.id], copias: { [comum.id]: 1 } };
    expect(forjarItem(pouco, comum.id, () => 0, 1)).toMatchObject({ ok: false, codigo: 'copias_insuficientes' });
    expect(pouco).toEqual({ inventario: [comum.id], copias: { [comum.id]: 1 } });
    const preso = tres(comum.id);
    prenderItem(preso, comum.id);
    expect(forjarItem(preso, comum.id, () => 0, 1)).toMatchObject({ ok: false, codigo: 'copias_insuficientes' });
    expect(preso.copias).toEqual({ [comum.id]: 2 });
    expect(forjarItem(tres(lendario.id), lendario.id, () => 0, 1)).toMatchObject({ ok: false, codigo: 'raridade_maxima' });
    expect(forjarItem({}, 'nada-disso', () => 0, 1)).toMatchObject({ ok: false, codigo: 'item_inexistente' });
    expect(COPIAS_FORJA).toBe(3);
  });
});

describe('forja: rota', () => {
  it('forja pela API e recusa quem não tem cópias', async () => {
    const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
    const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
    let n = 0;
    const req = async (path: string, body: unknown, token?: string) => {
      const headers: Record<string, string> = { 'cf-connecting-ip': `10.8.0.${++n % 250}`, 'content-type': 'application/json' };
      if (token) headers.authorization = `Bearer ${token}`;
      const r = await handle(new Request(`https://api.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), m.env, deps);
      return { status: r.status, j: (await r.json().catch(() => null)) as any };
    };
    const a = (await req('/online/conta', { apelido: 'Forja_F' })).j as { id: string; token: string };
    expect((await req('/online/colecao/forjar', { itemId: comum.id }, a.token)).j.codigo).toBe('copias_insuficientes');
    expect((await req('/online/colecao/forjar', { itemId: 1 }, a.token)).status).toBe(400);
    // dá 3 cópias livres direto no registro da conta (baú teria sorteio do servidor)
    const st = m.contas.estado(a.id).store;
    const rec = st.get('c') as EcoCampos;
    st.set('c', { ...rec, inventario: [comum.id], copias: { [comum.id]: 2 } });
    const r = await req('/online/colecao/forjar', { itemId: comum.id }, a.token);
    expect(r.status).toBe(200);
    expect(r.j).toMatchObject({ ok: true, de: comum.id, raridade: 'raro', novo: true, copias: {} });
    expect(r.j.inventario).toEqual([r.j.item]);
    expect(raros.map((x) => x.id)).toContain(r.j.item);
    expect((await req('/online/colecao/forjar', { itemId: comum.id }, a.token)).j.codigo).toBe('copias_insuficientes');
  });
});
