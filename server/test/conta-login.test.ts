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
  return { req };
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
});
