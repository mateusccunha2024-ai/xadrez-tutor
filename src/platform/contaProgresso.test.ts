import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAVES_DA_CONTA, enviarProgresso, pausarEnvio, PROG_EM_KEY, PROG_PAUSA_KEY, sairDaConta } from './contaProgresso';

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

describe('enviarProgresso com versão', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('manda a base conhecida e guarda o `em` do servidor', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000', 'xt.escola': '{"n":1}' });
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => { urls.push(u); return json({ ok: true, em: 2000 }); });
    expect(await enviarProgresso(conta, {}, s)).toBe('enviado');
    expect(urls[0]).toContain('/online/progresso?base=1000');
    expect(s.getItem(PROG_EM_KEY)).toBe('2000');
  });

  it('409 (a conta tem progresso mais novo): baixa o da conta em vez de subir', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000', 'xt.escola': 'velho' });
    vi.stubGlobal('fetch', async (_u: string, o: RequestInit) => (o.method === 'POST'
      ? json({ erro: 'x', codigo: 'progresso_desatualizado', em: 3000 }, 409)
      : json({ dados: JSON.stringify({ 'xt.escola': 'novo' }), em: 3000 })));
    expect(await enviarProgresso(conta, { aoConflito: 'baixar' }, s)).toBe('baixado');
    expect(s.getItem('xt.escola')).toBe('novo');
    expect(s.getItem(PROG_EM_KEY)).toBe('3000');
  });

  it('409 com aoConflito avisar: não mexe em nada; forcar manda sem base', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000', 'xt.escola': 'meu' });
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => { urls.push(u); return u.includes('base=') ? json({ codigo: 'progresso_desatualizado' }, 409) : json({ ok: true, em: 4000 }); });
    expect(await enviarProgresso(conta, { aoConflito: 'avisar' }, s)).toBe('conflito');
    expect(s.getItem('xt.escola')).toBe('meu');
    expect(await enviarProgresso(conta, { forcar: true }, s)).toBe('enviado');
    expect(urls[1]).not.toContain('base=');
    expect(s.getItem(PROG_EM_KEY)).toBe('4000');
  });

  it('pausarEnvio esquece a versão e marca a conta; um envio pedido tira a pausa', async () => {
    const s = mem({ [PROG_EM_KEY]: '1000' });
    pausarEnvio(conta.id, s);
    expect(s.getItem(PROG_EM_KEY)).toBeNull();
    expect(s.getItem(PROG_PAUSA_KEY)).toBe(conta.id);
    vi.stubGlobal('fetch', async () => json({ ok: true, em: 5000 }));
    await enviarProgresso(conta, { forcar: true }, s);
    expect(s.getItem(PROG_PAUSA_KEY)).toBeNull();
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
