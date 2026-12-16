import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000' });
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.0.${++n % 250}` };
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  return { req, m };
}

describe('excluir a própria conta (LGPD)', () => {
  it('sem token não exclui; exige o apelido exato', async () => {
    const { req } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Lia_x' })).j;
    expect((await req('POST', '/online/conta/excluir', { confirmar: 'Lia_x' })).status).toBe(401);
    expect((await req('POST', '/online/conta/excluir', { confirmar: 'lia_x' }, c.token)).status).toBe(400);
    expect((await req('GET', '/online/me', undefined, c.token)).status).toBe(200);
  });
  it('conta sem senha: apelido confirma, a conta some e o token para de valer', async () => {
    const { req } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Lia_y' })).j;
    const r = await req('POST', '/online/conta/excluir', { confirmar: 'Lia_y' }, c.token);
    expect(r.status).toBe(200);
    expect((await req('GET', '/online/me', undefined, c.token)).status).toBe(401);
  });
  it('conta com senha: só com a senha certa (token roubado sozinho não basta)', async () => {
    const { req } = setup();
    const c = (await req('POST', '/online/conta', { apelido: 'Lia_z', senha: 'segredo1' })).j;
    expect((await req('POST', '/online/conta/excluir', { confirmar: 'Lia_z' }, c.token)).status).toBe(403);
    expect((await req('POST', '/online/conta/excluir', { confirmar: 'Lia_z', senha: 'errada1' }, c.token)).status).toBe(403);
    expect((await req('GET', '/online/me', undefined, c.token)).status).toBe(200);
    expect((await req('POST', '/online/conta/excluir', { confirmar: 'Lia_z', senha: 'segredo1' }, c.token)).status).toBe(200);
    expect((await req('POST', '/online/login', { apelido: 'Lia_z', senha: 'segredo1' })).status).toBe(401);
  });
});
