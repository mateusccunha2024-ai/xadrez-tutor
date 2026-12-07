import { describe, expect, it } from 'vitest';
import { handle, jsonRes, mkDeps, mkEnvOnline } from './helpers';

/** Painel web /admin: login GitHub (OAuth) só para quem está em ADMIN_GITHUB; a sessão acessa as rotas de admin. */
function setup(loginGitHub: string) {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', GH_OAUTH_ID: 'id-teste', GH_OAUTH_SECRET: 'segredo-teste', ADMIN_GITHUB: 'Dono-Xadrez, outro' });
  const { deps } = mkDeps((url) => {
    if (url === 'https://github.com/login/oauth/access_token') return jsonRes({ access_token: 'gho_teste' });
    if (url === 'https://api.github.com/user') return jsonRes({ login: loginGitHub });
    return jsonRes({}, 500);
  }, () => m.t.now);
  const get = (path: string, headers: Record<string, string> = {}) =>
    handle(new Request(`https://api.test${path}`, { headers: { 'cf-connecting-ip': '10.9.0.1', ...headers } }), m.env, deps);
  /** entrar → volta (com o state e o cookie certos). Devolve o Location final. */
  const login = async () => {
    const r1 = await get('/online/gh/entrar');
    expect(r1.status).toBe(302);
    const loc = new URL(r1.headers.get('location')!);
    expect(loc.origin + loc.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(loc.searchParams.get('redirect_uri')).toBe('https://api.test/online/gh/volta');
    const state = loc.searchParams.get('state')!;
    const r2 = await get(`/online/gh/volta?code=codigo-do-github&state=${state}`, { cookie: `gh_st=${state}` });
    expect(r2.status).toBe(302);
    return r2.headers.get('location')!;
  };
  return { m, get, login };
}

describe('login GitHub do painel /admin', () => {
  it('recusa quem não está em ADMIN_GITHUB (sem sessão)', async () => {
    const { login } = setup('intruso');
    const loc = await login();
    expect(loc).toBe('https://api.test/admin#erro=recusado');
    expect(loc).not.toContain('sessao=');
  });

  it('recusa volta sem o state/cookie certo', async () => {
    const { get } = setup('dono-xadrez');
    const r = await get('/online/gh/volta?code=abc&state=aaaaaaaaaaaaaaaaaaaaaaaa');
    expect(r.headers.get('location')).toBe('https://api.test/admin#erro=expirou');
  });

  it('sessão válida acessa /online/admin/usuarios; token falso não', async () => {
    const { get, login, m } = setup('Dono-Xadrez');
    const loc = await login();
    const sessao = new URLSearchParams(loc.split('#')[1]).get('sessao')!;
    expect(sessao.split('.')).toHaveLength(3);
    const ok = await get('/online/admin/usuarios', { authorization: `Bearer ${sessao}` });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ usuarios: [] });
    const falso = await get('/online/admin/usuarios', { authorization: `Bearer ${sessao.slice(0, -2)}xx` });
    expect(falso.status).toBe(401);
    // expira em 12 h
    m.t.now += 12 * 3600_000 + 1000;
    expect((await get('/online/admin/usuarios', { authorization: `Bearer ${sessao}` })).status).toBe(401);
  });

  it('serve a página /admin', async () => {
    const { get } = setup('x');
    const r = await get('/admin');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(await r.text()).toContain('/online/gh/entrar');
  });
});
