import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

describe('backup do servidor', () => {
  it('exporta contas e KV só com o segredo; restaura numa conta nova', async () => {
    const S = 'segredo-adm-backup-123';
    const m = mkEnvOnline({ ADMIN_SECRET: S, ONLINE_IP_PER_MINUTE: '10000' });
    const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
    const req = async (env: any, metodo: string, path: string, body?: unknown, token?: string) => {
      const headers: Record<string, string> = { 'cf-connecting-ip': '10.9.0.1' };
      if (token) headers.authorization = `Bearer ${token}`;
      const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, deps);
      return { status: r.status, j: (await r.json().catch(() => null)) as any };
    };
    const c = (await req(m.env, 'POST', '/online/conta', { apelido: 'Zeca9', senha: 'segredo1' })).j;
    expect((await req(m.env, 'GET', '/online/admin/backup/kv', undefined, 'errado')).status).toBe(404);
    const kv = (await req(m.env, 'GET', '/online/admin/backup/kv', undefined, S)).j;
    expect(kv.chaves.some((k: any) => k.nome === `ativ:${c.id}`)).toBe(true);
    // conta: o teste usa idFromName; o backup por id hex vem da API da Cloudflare em produção
    const stub = (m.env as any).CONTAS.get((m.env as any).CONTAS.idFromName(c.id));
    const dados = await (await stub.fetch('https://do/_backup', { method: 'POST', body: '{}', headers: { 'x-backup': S } })).json();
    expect(dados.c.apelido).toBe('Zeca9');
    expect((await stub.fetch('https://do/_backup', { method: 'POST', body: '{}', headers: { 'x-backup': 'x' } })).status).toBe(404);
    // restaurar NÃO aceita o ADMIN_SECRET; sem RESTORE_SECRET (ou curto, ou igual ao ADMIN_SECRET) fica desligada
    expect((await req(m.env, 'POST', '/online/admin/restaurar/kv', { chaves: [] }, S)).status).toBe(404);
    expect((await stub.fetch('https://do/_restaurar', { method: 'POST', body: '{}', headers: { 'x-backup': S } })).status).toBe(404);
    for (const ruim of ['curto-demais', S]) {
      const mr = mkEnvOnline({ ADMIN_SECRET: S, RESTORE_SECRET: ruim, ONLINE_IP_PER_MINUTE: '10000' });
      expect((await req(mr.env, 'POST', '/online/admin/restaurar/kv', { chaves: [] }, ruim)).status).toBe(404);
    }
    // conta nova (outro env, com RESTORE_SECRET só para a migração): restaura e entra com a mesma senha
    const R = 'segredo-de-restauracao-com-32-caracteres-ou-mais';
    const m2 = mkEnvOnline({ ADMIN_SECRET: S, RESTORE_SECRET: R, ONLINE_IP_PER_MINUTE: '10000' });
    expect((await req(m2.env, 'POST', '/online/admin/restaurar/conta', { objetos: [{ nome: c.id, dados }] }, S)).status).toBe(404);
    expect((await req(m2.env, 'POST', '/online/admin/restaurar/conta', { objetos: [{ nome: c.id, dados }] }, R)).j.ok).toBe(1);
    expect((await req(m2.env, 'POST', '/online/admin/restaurar/kv', { chaves: kv.chaves }, R)).status).toBe(200);
    const me = await req(m2.env, 'GET', '/online/me', undefined, c.token);
    expect(me.j.apelido).toBe('Zeca9');
    expect((await req(m2.env, 'POST', '/online/login', { apelido: 'Zeca9', senha: 'segredo1' })).status).toBe(200);
  });

  it('rejeita corpo de backup acima de 2 MiB', async () => {
    const m = mkEnvOnline({ ADMIN_SECRET: 'admin-segredo-backup-limite', ONLINE_IP_PER_MINUTE: '10000' });
    const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
    const body = ' '.repeat(2 * 1024 * 1024 + 1);
    const request = new Request('https://api.test/online/admin/backup/kv', {
      method: 'POST',
      headers: {
        authorization: 'Bearer admin-segredo-backup-limite',
        'cf-connecting-ip': '10.9.0.2',
      },
      body,
    });
    const response = await handle(request, m.env, deps);
    expect(response.status).toBe(413);
  });

});
