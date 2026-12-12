import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

/**
 * Custo na Cloudflare: quantas chamadas de Durable Object cada pedido frequente gasta.
 * (No plano grátis o limite é de chamadas de DO por dia; ver docs/OTIMIZACAO.md.)
 */
function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  const chamadas = { n: 0 };
  for (const ns of [m.contas, m.games, m.fila, m.chats]) {
    const get = ns.get.bind(ns);
    ns.get = (id: string) => {
      const stub = get(id);
      return { fetch: (i: string | Request, init?: RequestInit) => { chamadas.n++; return stub.fetch(i, init); } };
    };
  }
  let ip = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.2.0.${++ip % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const conta = async (apelido: string) => {
    const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string; apelido: string };
    await req('POST', '/online/social/idade', { maior13: true }, c.token);
    return c;
  };
  /** Chamadas de DO gastas por um pedido. */
  const custo = async (metodo: string, path: string, token: string) => {
    const antes = chamadas.n;
    const r = await req(metodo, path, undefined, token);
    expect(r.status).toBe(200);
    return { chamadas: chamadas.n - antes, j: r.j };
  };
  return { ...m, req, conta, custo };
}

describe('custo em chamadas de Durable Object', () => {
  it('rota social: a autenticação já traz a parte social (1 chamada à conta, não 2)', async () => {
    const s = setup();
    const a = await s.conta('Custo_A');
    // /estado sem amigos: só a conta (auth + social juntos)
    expect((await s.custo('GET', '/online/social/estado', a.token)).chamadas).toBe(1);
  });

  it('/estado?leve=1 não abre o objeto de cada amigo e traz o que os vigias usam', async () => {
    const s = setup();
    const a = await s.conta('Custo_A');
    for (const n of ['Custo_B', 'Custo_C', 'Custo_D']) {
      const b = await s.conta(n);
      await s.req('POST', '/online/social/amigos/pedir', { codigo: b.apelido }, a.token);
      await s.req('POST', '/online/social/amigos/aceitar', { id: a.id }, b.token);
    }
    const cheio = await s.custo('GET', '/online/social/estado', a.token);
    const leve = await s.custo('GET', '/online/social/estado?leve=1', a.token);
    expect(cheio.chamadas).toBe(1 + 3); // conta + um por amigo
    expect(leve.chamadas).toBe(1);
    expect(leve.j.amigos.map((x: { apelido: string }) => x.apelido).sort()).toEqual(['Custo_B', 'Custo_C', 'Custo_D']);
    expect(leve.j.amigos[0].id).toMatch(/^[a-f0-9]{16}$/);
    expect(Array.isArray(leve.j.recebidos)).toBe(true);
  });

  it('/online/avisos (serviço do Android) usa o estado leve: não cresce com o número de amigos', async () => {
    const s = setup();
    const a = await s.conta('Custo_A');
    for (const n of ['Custo_B', 'Custo_C']) {
      const b = await s.conta(n);
      await s.req('POST', '/online/social/amigos/pedir', { codigo: b.apelido }, a.token);
      await s.req('POST', '/online/social/amigos/aceitar', { id: a.id }, b.token);
    }
    const r = await s.custo('GET', '/online/avisos', a.token);
    // antes: auth + 2× social + 2 amigos = 5; agora: só a conta (sem conversas ainda)
    expect(r.chamadas).toBe(1);
    expect(r.j.estado.amigos).toHaveLength(2);
    expect(r.j.estado.amigos[0].apelido).toBeTruthy();
  });
});

describe('custo do /online/me', () => {
  it('fora da fila: ?fila=0 não chama a fila; sem o parâmetro (app antigo) chama, mas não grava nada', async () => {
    const s = setup();
    const a = await s.conta('Custo_A');
    expect((await s.custo('GET', '/online/me?fila=0', a.token)).chamadas).toBe(1);
    expect((await s.custo('GET', '/online/me', a.token)).chamadas).toBe(2);
    expect(s.fila.estado('fila').store.get('f')).toBeUndefined(); // ping de quem não está na fila não escreve
  });
});

describe('escritas no storage da conta', () => {
  it('consultar a carteira de novo no mesmo dia não grava nada', async () => {
    const s = setup();
    const a = await s.conta('Custo_A');
    await s.custo('GET', '/online/carteira', a.token); // 1ª do dia: cria as missões de hoje (grava)
    const st = s.contas.estado(a.id).store;
    const put = st.set.bind(st);
    let escritas = 0;
    st.set = (k: string, v: unknown) => { if (k === 'c') escritas++; return put(k, v); };
    const r = await s.custo('GET', '/online/carteira', a.token);
    expect(typeof r.j.moedas).toBe('number');
    expect(escritas).toBe(0);
  });
});
