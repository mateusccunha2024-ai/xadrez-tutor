import { signJwt, verifyJwt } from '../jwt';
import type { Deps, Env } from '../types';
import { b64urlEncode, safeEqual } from '../util';

/** Login do painel web /admin pelo GitHub (OAuth). Só entra quem está em ADMIN_GITHUB. Sessão: JWT de 12 h. */
export const SESSAO_GH_SEG = 12 * 3600;
const CHAVE = (env: Env) => `${env.JWT_SECRET}:painel-admin-github`; // chave separada: a sessão do app não vale aqui e vice-versa

function logins(env: Env): string[] {
  return (env.ADMIN_GITHUB ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}
const redir = (to: string, extra: Record<string, string> = {}) =>
  new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', ...extra } });
const cookie = (req: Request, nome: string) => new RegExp(`(?:^|;\\s*)${nome}=([\\w-]+)`).exec(req.headers.get('cookie') ?? '')?.[1] ?? '';

/** Devolve o login do GitHub se o pedido traz uma sessão válida do painel (e o login ainda está em ADMIN_GITHUB). */
export async function sessaoGitHub(request: Request, env: Env, now: number): Promise<string | null> {
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!m || !env.JWT_SECRET || !m[1].includes('.')) return null;
  const c = await verifyJwt(m[1], CHAVE(env), now);
  if (!c || !c.sub.startsWith('gh:')) return null;
  const login = c.sub.slice(3);
  return logins(env).includes(login) ? login : null;
}

/** Bearer ADMIN_SECRET ou sessão GitHub do painel. */
export async function adminExterno(request: Request, env: Env, now: number): Promise<boolean> {
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (m && env.ADMIN_SECRET && (await safeEqual(m[1], env.ADMIN_SECRET))) return true;
  return !!(await sessaoGitHub(request, env, now));
}

/** GET /online/gh/entrar e /online/gh/volta. Devolve null se não for rota daqui. */
export async function handleGitHub(request: Request, env: Env, deps: Deps): Promise<Response | null> {
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.pathname.startsWith('/online/gh/')) return null;
  const painel = `${url.origin}/admin`;
  const volta = `${url.origin}/online/gh/volta`;
  if (!env.GH_OAUTH_ID || !env.GH_OAUTH_SECRET || !logins(env).length) return redir(`${painel}#erro=nao_configurado`);

  if (url.pathname === '/online/gh/entrar') {
    const state = b64urlEncode(crypto.getRandomValues(new Uint8Array(24)));
    await env.KV.put(`ghst:${state}`, '1', { expirationTtl: 600 });
    const q = new URLSearchParams({ client_id: env.GH_OAUTH_ID, redirect_uri: volta, scope: 'read:user', state, allow_signup: 'false' });
    return redir(`https://github.com/login/oauth/authorize?${q}`, {
      'set-cookie': `gh_st=${state}; Path=/online/gh/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
    });
  }
  if (url.pathname !== '/online/gh/volta') return null;

  const code = url.searchParams.get('code') ?? '';
  const state = url.searchParams.get('state') ?? '';
  const limpa = { 'set-cookie': 'gh_st=; Path=/online/gh/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' };
  if (!code || code.length > 100 || !/^[\w-]{20,64}$/.test(state) || cookie(request, 'gh_st') !== state || !(await env.KV.get(`ghst:${state}`))) {
    return redir(`${painel}#erro=expirou`, limpa);
  }
  await env.KV.delete(`ghst:${state}`);
  try {
    const t = await deps.fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ client_id: env.GH_OAUTH_ID, client_secret: env.GH_OAUTH_SECRET, code, redirect_uri: volta }),
    });
    const tok = ((await t.json()) as { access_token?: string }).access_token;
    if (!tok) return redir(`${painel}#erro=github`, limpa);
    const u = await deps.fetch('https://api.github.com/user', {
      headers: { authorization: `Bearer ${tok}`, accept: 'application/vnd.github+json', 'user-agent': 'xadrez-tutor-admin' },
    });
    const login = String(((await u.json()) as { login?: string }).login ?? '').toLowerCase();
    if (!u.ok || !login || !logins(env).includes(login)) return redir(`${painel}#erro=recusado`, limpa);
    const iat = Math.floor(deps.now() / 1000);
    const jwt = await signJwt({ sub: `gh:${login}`, plan: 'free', iat, exp: iat + SESSAO_GH_SEG }, CHAVE(env));
    return redir(`${painel}#sessao=${jwt}&login=${encodeURIComponent(login)}`, limpa);
  } catch {
    return redir(`${painel}#erro=github`, limpa);
  }
}
