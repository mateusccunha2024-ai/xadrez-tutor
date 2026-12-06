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
  it('ADM: só com o código; dá título, vê usuários, escolhe 1 ADM extra', async () => {
    const { req } = setup();
    const dono = (await req('POST', '/online/conta', { apelido: 'Mestre1', senha: 'segredo1' })).j;
    const bia = (await req('POST', '/online/conta', { apelido: 'Bia22' })).j;
    const caio = (await req('POST', '/online/conta', { apelido: 'Caio33' })).j;
    expect((await req('GET', '/online/admin/usuarios', undefined, dono.token)).status).toBe(404);
    expect((await req('POST', '/online/admin/virar', { codigo: 'errado' }, dono.token)).status).toBe(404);
    expect((await req('POST', '/online/admin/virar', { codigo: 'codigo-secreto-adm-123456' }, dono.token)).status).toBe(200);
    const us = (await req('GET', '/online/admin/usuarios', undefined, dono.token)).j;
    expect(us.usuarios.map((u: any) => u.apelido).sort()).toEqual(['Bia22', 'Caio33', 'Mestre1']);
    expect((await req('POST', '/online/admin/dar', { apelido: 'Bia22', item: 't:rei' }, dono.token)).status).toBe(200);
    expect((await req('GET', '/online/me', undefined, bia.token)).j.dados).toEqual(['t:rei']);
    // ADM extra: só um; o novo tira o anterior; o extra não promove ninguém
    await req('POST', '/online/admin/promover', { apelido: 'Bia22' }, dono.token);
    await req('POST', '/online/admin/promover', { apelido: 'Caio33' }, dono.token);
    expect((await req('GET', '/online/me', undefined, bia.token)).j.admin).toBe(null);
    expect((await req('GET', '/online/me', undefined, caio.token)).j.admin).toBe('extra');
    expect((await req('POST', '/online/admin/promover', { apelido: 'Bia22' }, caio.token)).status).toBe(403);
    // moderação antiga aceita a conta ADM
    expect((await req('GET', '/online/admin/denuncias', undefined, caio.token)).status).toBe(200);
    expect((await req('GET', '/online/admin/denuncias', undefined, bia.token)).status).toBe(404);
  });
});
