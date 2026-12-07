/** ADM v2: login com GitHub OAuth. Só os logins de ADMIN_GITHUB_LOGINS recebem o JWT de ADM; qualquer outro = 404. */
import type { Deps, Env } from '../types';
import { corsAdmin, emitirState, adminConfigurado, adminPermitido, emitirTokenAdm, origemSiteAdm, stateValido } from './auth';

type Cors = Record<string, string>;
const naoEncontrado = (cors: Cors) => new Response(JSON.stringify({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
const erro = (codigo: string, status: number, cors: Cors) => new Response(JSON.stringify({ codigo }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
const redirecionar = (destino: string) => new Response(null, { status: 302, headers: { location: destino, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });

const configurado = (env: Env) => !!env.GITHUB_OAUTH_CLIENT_ID && !!env.GITHUB_OAUTH_CLIENT_SECRET && !!origemSiteAdm(env) && adminConfigurado(env);

export async function handleOAuth(request: Request, env: Env, deps: Deps, path: string): Promise<Response | null> {
  if (path !== '/admin/oauth/login' && path !== '/admin/oauth/callback') return null;
  const url = new URL(request.url);
  const cors = corsAdmin(request.headers.get('origin'), env);
  if (request.method !== 'GET' || !configurado(env)) return naoEncontrado(cors);
  const callback = `${url.origin}/admin/oauth/callback`;
  const now = deps.now();

  if (path === '/admin/oauth/login') {
    const q = new URLSearchParams({ client_id: env.GITHUB_OAUTH_CLIENT_ID!, redirect_uri: callback, state: await emitirState(env, now), allow_signup: 'false' });
    return redirecionar(`https://github.com/login/oauth/authorize?${q}`);
  }

  // ---- callback ----
  const code = url.searchParams.get('code') ?? '';
  const state = url.searchParams.get('state') ?? '';
  if (!code || code.length > 200 || !(await stateValido(env, state, now))) return erro('state_invalido', 400, cors);
  const tk = await deps.fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'metchess-admin' },
    body: JSON.stringify({ client_id: env.GITHUB_OAUTH_CLIENT_ID, client_secret: env.GITHUB_OAUTH_CLIENT_SECRET, code, redirect_uri: callback }),
  });
  if (!tk.ok) return erro('github_indisponivel', 502, cors);
  const accessToken = ((await tk.json()) as { access_token?: unknown }).access_token;
  if (typeof accessToken !== 'string' || !accessToken) return erro('codigo_invalido', 400, cors);
  const us = await deps.fetch('https://api.github.com/user', {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/vnd.github+json', 'user-agent': 'metchess-admin' },
  });
  if (!us.ok) return erro('github_indisponivel', 502, cors);
  const gh = (await us.json()) as { login?: unknown; id?: unknown };
  const login = gh.login;
  // fora da lista: 404, como se a rota não existisse
  if (!adminPermitido(env, login, gh.id)) return naoEncontrado(cors);
  const { token } = await emitirTokenAdm(env, String(login), now, typeof gh.id === 'number' ? gh.id : undefined);
  const base = origemSiteAdm(env)!;
  const destino = (() => {
    const u = new URL(env.ADMIN_SITE_URL!);
    u.hash = '';
    return u.toString().replace(/#$/, '') || base;
  })();
  return redirecionar(`${destino}#token=${encodeURIComponent(token)}`);
}
