import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

function setup() {
  const m = mkEnvOnline({ ADMIN_SECRET: 'codigo-secreto-adm-123456', ONLINE_IP_PER_MINUTE: '10000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string, raw?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.3.0.${++n % 250}` };
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  return { req, m };
}

describe('conta com senha, progresso e painel ADM', () => {
  it('cria com senha, entra em outro aparelho, guarda e baixa o progresso', async () => {
    const { req } = setup();
    expect((await req('POST', '/online/conta', { apelido: 'Ana1', senha: '123' })).status).toBe(400);
    const c = (await req('POST', '/online/conta', { apelido: 'Ana1', senha: 'segredo1', email: 'ana@x.com' })).j;
    expect((await req('POST', '/online/login', { apelido: 'Ana1', senha: 'errada1' })).status).toBe(401);
    const l = await req('POST', '/online/login', { apelido: 'ana1', senha: 'segredo1' });
    expect(l.status).toBe(200);
    expect(l.j.token).not.toBe(c.token);
    const me = (await req('GET', '/online/me', undefined, l.j.token)).j;
    expect(me).toMatchObject({ apelido: 'Ana1', temSenha: true, admin: null });
    expect(JSON.stringify(me)).not.toContain('ana@x.com');
    const prog = JSON.stringify({ 'xt.a': 'x'.repeat(250_000) });
    expect((await req('POST', '/online/progresso', undefined, c.token, prog)).status).toBe(200);
    expect((await req('GET', '/online/progresso', undefined, l.j.token)).j.dados).toBe(prog);
    // trocar a senha exige a atual
    expect((await req('POST', '/online/senha', { senha: 'nova1234' }, c.token)).status).toBe(403);
    expect((await req('POST', '/online/senha', { senha: 'nova1234', atual: 'segredo1' }, c.token)).status).toBe(200);
  });
  it('ADM pela conta acabou: /virar e /online/admin/* respondem 404 e o campo admin não dá poder', async () => {
    const { req } = setup();
    const dono = (await req('POST', '/online/conta', { apelido: 'Mestre1', senha: 'segredo1' })).j;
    await req('POST', '/online/conta', { apelido: 'Bia22' });
    expect((await req('POST', '/online/admin/virar', { codigo: 'codigo-secreto-adm-123456' }, dono.token)).status).toBe(404);
    for (const p of ['/online/admin/usuarios', '/online/admin/denuncias', '/online/admin/revisao']) {
      expect((await req('GET', p, undefined, dono.token)).status).toBe(404);
      expect((await req('GET', p, undefined, 'codigo-secreto-adm-123456')).status).toBe(404); // nem o segredo vale (só no backup)
    }
    expect((await req('POST', '/online/admin/dar', { apelido: 'Bia22', item: 't:rei' }, dono.token)).status).toBe(404);
    expect((await req('GET', '/online/me', undefined, dono.token)).j.admin).toBe(null);
  });

  it('progresso com versão: aparelho com base velha leva 409 e não apaga o progresso novo', async () => {
    const { req } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Ver1', senha: 'segredo1' })).j;
    const r1 = await req('POST', '/online/progresso?base=0', undefined, c.token, JSON.stringify({ 'xt.a': 'novo' }));
    expect(r1.status).toBe(200);
    const em = r1.j.em as number;
    // outro aparelho que nunca baixou (base 0) ou com base antiga: recusado
    const r2 = await req('POST', `/online/progresso?base=${em - 1}`, undefined, c.token, JSON.stringify({ 'xt.a': 'velho' }));
    expect(r2.status).toBe(409);
    expect(r2.j).toMatchObject({ codigo: 'progresso_desatualizado', em });
    expect((await req('GET', '/online/progresso', undefined, c.token)).j.dados).toBe(JSON.stringify({ 'xt.a': 'novo' }));
    // com a base certa substitui; sem base (forçar) também
    expect((await req('POST', `/online/progresso?base=${em}`, undefined, c.token, JSON.stringify({ 'xt.a': 'v2' }))).status).toBe(200);
    expect((await req('POST', '/online/progresso', undefined, c.token, JSON.stringify({ 'xt.a': 'v3' }))).status).toBe(200);
    expect((await req('GET', '/online/progresso', undefined, c.token)).j.dados).toBe(JSON.stringify({ 'xt.a': 'v3' }));
  });
  it('progresso menor que o anterior: apaga os pedaços que sobraram', async () => {
    const { req, m } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Ped1', senha: 'segredo1' })).j;
    const grande = JSON.stringify({ 'xt.a': 'x'.repeat(250_000) });
    expect((await req('POST', '/online/progresso', undefined, c.token, grande)).status).toBe(200);
    const st = m.contas.states.get(c.id)!.store;
    const pedacos = () => [...st.keys()].filter((k) => /^prog:\d+$/.test(k)).length;
    expect(pedacos()).toBeGreaterThan(1);
    const pequeno = JSON.stringify({ 'xt.a': 'y' });
    expect((await req('POST', '/online/progresso', undefined, c.token, pequeno)).status).toBe(200);
    expect(pedacos()).toBe(1);
    expect((await req('GET', '/online/progresso', undefined, c.token)).j.dados).toBe(pequeno);
  });
  it('trocar a senha derruba as sessões dos outros aparelhos e mantém a de quem trocou', async () => {
    const { req } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Sen1', senha: 'segredo1' })).j;
    const l1 = (await req('POST', '/online/login', { apelido: 'Sen1', senha: 'segredo1' })).j;
    const l2 = (await req('POST', '/online/login', { apelido: 'Sen1', senha: 'segredo1' })).j;
    expect((await req('POST', '/online/senha', { senha: 'nova1234', atual: 'segredo1' }, l1.token)).status).toBe(200);
    expect((await req('GET', '/online/me', undefined, l1.token)).status).toBe(200);
    expect((await req('GET', '/online/me', undefined, c.token)).status).toBe(401);
    expect((await req('GET', '/online/me', undefined, l2.token)).status).toBe(401);
    // a nova senha entra normalmente
    expect((await req('POST', '/online/login', { apelido: 'Sen1', senha: 'nova1234' })).status).toBe(200);
  });
  it('aceita trocar de uma conta para outra com uma nova autenticação', async () => {
    const { req } = setup();
    await req('POST', '/online/conta', { apelido: 'ContaA1', senha: 'senha-a1' });
    await req('POST', '/online/conta', { apelido: 'ContaB1', senha: 'senha-b1' });
    const a = await req('POST', '/online/login', { apelido: 'ContaA1', senha: 'senha-a1' });
    expect(a.status).toBe(200);
    const b = await req('POST', '/online/login', { apelido: 'ContaB1', senha: 'senha-b1' });
    expect(b.status).toBe(200);
    expect(b.j.id).not.toBe(a.j.id);
    expect((await req('GET', '/online/me', undefined, b.j.token)).j.apelido).toBe('ContaB1');
  });

  it('login: no máximo 10 tentativas por hora para a mesma conta, mesmo de IPs diferentes', async () => {
    const { req, m } = setup();
    await req('POST', '/online/conta', { apelido: 'Lim1', senha: 'segredo1' });
    for (let i = 0; i < 10; i++) expect((await req('POST', '/online/login', { apelido: 'Lim1', senha: 'errada' + i })).status).toBe(401);
    expect((await req('POST', '/online/login', { apelido: 'Lim1', senha: 'segredo1' })).status).toBe(429);
    m.t.now += 3_600_000;
    expect((await req('POST', '/online/login', { apelido: 'Lim1', senha: 'segredo1' })).status).toBe(200);
  });
});
