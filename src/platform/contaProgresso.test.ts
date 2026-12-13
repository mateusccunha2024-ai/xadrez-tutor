import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAVES_DA_CONTA, PROG_EM_KEY, sairDaConta, sincronizar, type Idb } from './contaProgresso';

function mem(ini: Record<string, string> = {}) {
  const m = new Map(Object.entries(ini));
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  } as unknown as Storage & { m: Map<string, string> };
}
const conta = { id: 'abcdef0123456789', token: 'abcdef0123456789.seg', apelido: 'Ana', rating: 1200 };
const json = (j: unknown, status = 200) => new Response(JSON.stringify(j), { status });

describe('sincronizar (junta, nunca apaga)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const semIdb: Idb = { exportJson: async () => JSON.stringify({ version: 1, data: {} }), importJson: async () => undefined };

  it('manda a base conhecida; não reenvia a mesma foto', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000', 'xt.escola': '{"n":1}' });
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => { urls.push(u); return json({ ok: true, em: 2000 }); });
    expect((await sincronizar(conta, {}, s, semIdb)).enviado).toBe(true);
    expect(urls[0]).toContain('/online/progresso?base=1000');
    expect(s.getItem(PROG_EM_KEY)).toBe('2000');
    expect((await sincronizar(conta, {}, s, semIdb)).enviado).toBe(false);
    expect(urls).toHaveLength(1);
  });

  it('409: baixa, junta e manda a junção; fila de compras não vem da conta', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000', 'xt.lessons': '["a","b"]', 'xt.puzzles': '{"rating":900}' });
    const corpos: Record<string, string>[] = [];
    vi.stubGlobal('fetch', async (u: string, o: RequestInit) => {
      if (o.method === 'GET') return json({ dados: JSON.stringify({ 'xt.lessons': '["c"]', 'xt.puzzles': '{"rating":1100}', 'xt.moedas.pendentes': '[1]' }), em: 3000 });
      corpos.push(JSON.parse(String(o.body)));
      return u.includes('base=1000') ? json({ codigo: 'progresso_desatualizado', em: 3000 }, 409) : json({ ok: true, em: 4000 });
    });
    expect(await sincronizar(conta, {}, s, semIdb)).toMatchObject({ enviado: true, mudouLocal: true });
    expect(JSON.parse(s.getItem('xt.lessons')!)).toEqual(['a', 'b', 'c']);
    expect(JSON.parse(s.getItem('xt.puzzles')!).rating).toBe(1100);
    expect(s.getItem('xt.moedas.pendentes')).toBeNull();
    expect(corpos[1]['xt.moedas.pendentes']).toBeUndefined();
    expect(s.getItem(PROG_EM_KEY)).toBe('4000');
  });

  it('dois aparelhos com progresso diferente: login no segundo junta tudo nos dois lados', async () => {
    let srv: { dados: string | null; em: number } = { dados: null, em: 0 };
    vi.stubGlobal('fetch', async (u: string, o: RequestInit) => {
      if (o.method === 'GET') return json(srv);
      const b = /base=(\d+)/.exec(u);
      if (b && srv.dados && srv.em > Number(b[1])) return json({ codigo: 'progresso_desatualizado', em: srv.em }, 409);
      srv = { dados: String(o.body), em: srv.em + 1 };
      return json({ ok: true, em: srv.em });
    });
    const idb = (games: Record<string, unknown>) => { const o = { v: JSON.stringify({ version: 1, data: { games } }), exportJson: async () => o.v, importJson: async (j: string) => { o.v = j; } }; return o; };
    const A = mem({ 'xt.lessons': '["l1","l2"]', 'xt.jornada': '{"xp":500}', 'xt.settings': '{"tema":"verde","installId":"aaaaaaaaaaaaaaaa"}', 'xt.sync.ts': '{"xt.settings":100}' });
    const iA = idb({ g1: { id: 'g1' } });
    await sincronizar(conta, { puxar: true }, A, iA);
    const B = mem({ 'xt.lessons': '["l3"]', 'xt.jornada': '{"xp":200}', 'xt.settings': '{"tema":"azul","installId":"bbbbbbbbbbbbbbbb"}', 'xt.sync.ts': '{"xt.settings":200}' });
    const iB = idb({ g2: { id: 'g2' } });
    expect((await sincronizar(conta, { puxar: true }, B, iB)).mudouLocal).toBe(true);
    expect(JSON.parse(B.getItem('xt.lessons')!).sort()).toEqual(['l1', 'l2', 'l3']);
    expect(JSON.parse(B.getItem('xt.jornada')!)).toEqual({ xp: 500 });
    expect(JSON.parse(B.getItem('xt.settings')!)).toEqual({ tema: 'azul', installId: 'bbbbbbbbbbbbbbbb' });
    expect(Object.keys(JSON.parse(iB.v).data.games).sort()).toEqual(['g1', 'g2']);
    await sincronizar(conta, { puxar: true }, A, iA);
    expect(JSON.parse(A.getItem('xt.lessons')!).sort()).toEqual(['l1', 'l2', 'l3']);
    expect(JSON.parse(A.getItem('xt.settings')!).installId).toBe('aaaaaaaaaaaaaaaa');
    expect(Object.keys(JSON.parse(iA.v).data.games).sort()).toEqual(['g1', 'g2']);
  });
});

describe('sairDaConta', () => {
  it('remove o push da conta, desliga os avisos e limpa as chaves da conta; o progresso fica', async () => {
    const ini: Record<string, string> = { 'xt.online.conta': JSON.stringify(conta), 'xt.push': JSON.stringify({ perguntou: true, ativo: true, token: 'fcm-token' }), 'xt.escola': 'progresso' };
    for (const k of CHAVES_DA_CONTA) if (!(k in ini)) ini[k] = 'x';
    const s = mem(ini);
    const remover = vi.fn(async () => ({}));
    await sairDaConta(s, remover);
    expect(remover).toHaveBeenCalledWith(conta.token, 'fcm-token');
    for (const k of CHAVES_DA_CONTA) expect(s.getItem(k)).toBeNull();
    expect(JSON.parse(s.getItem('xt.push')!)).toMatchObject({ ativo: false, perguntou: true });
    expect(JSON.parse(s.getItem('xt.push')!).token).toBeUndefined();
    expect(s.getItem('xt.escola')).toBe('progresso');
  });
  it('sem rede: sai assim mesmo', async () => {
    const s = mem({ 'xt.online.conta': JSON.stringify(conta), 'xt.push': JSON.stringify({ ativo: true, token: 't' }) });
    await sairDaConta(s, async () => { throw new Error('rede'); });
    expect(s.getItem('xt.online.conta')).toBeNull();
  });
});
