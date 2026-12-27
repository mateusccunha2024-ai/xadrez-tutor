/** ADM v2: JWT de ADM (curto), estado assinado do OAuth e CORS só para o site de ADM. */
import { signJwt, verifyJwt } from '../jwt';
import type { Env } from '../types';
import { b64urlEncode } from '../util';

export const ADM_TTL_S = 30 * 60;
export const STATE_TTL_S = 10 * 60;
const AUD_ADM = 'adm';
const AUD_STATE = 'adm-state';

/** Logins permitidos (minúsculos). Vazio = ninguém entra. */
export function loginsPermitidos(env: Env): string[] {
  return (env.ADMIN_GITHUB_LOGINS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}
/** Ids numéricos do GitHub permitidos (o login pode ser trocado/reaproveitado; o id não). */
export function idsPermitidos(env: Env): number[] {
  return (env.ADMIN_GITHUB_IDS ?? '').split(',').map((s) => s.trim()).filter((s) => /^\d{1,15}$/.test(s)).map(Number);
}
/** Confere id E login quando os dois estão configurados; só o id basta se não houver logins; só o login (legado) se não houver ids. */
export function adminPermitido(env: Env, login: unknown, id: unknown): boolean {
  const logins = loginsPermitidos(env);
  const ids = idsPermitidos(env);
  if (!logins.length && !ids.length) return false;
  if (ids.length && !(typeof id === 'number' && ids.includes(id))) return false;
  if (logins.length && !(typeof login === 'string' && logins.includes(login.trim().toLowerCase()))) return false;
  return true;
}
export const adminConfigurado = (env: Env) => loginsPermitidos(env).length > 0 || idsPermitidos(env).length > 0;

/** Origem (esquema + domínio) do site de ADM, ou null se não configurado/ inválido. */
export function origemSiteAdm(env: Env): string | null {
  try {
    return env.ADMIN_SITE_URL ? new URL(env.ADMIN_SITE_URL).origin : null;
  } catch {
    return null;
  }
}

/** CORS de /admin/*: só a origem de ADMIN_SITE_URL. */
export function corsAdmin(origin: string | null, env: Env): Record<string, string> {
  const ok = origemSiteAdm(env);
  if (!origin || !ok || origin !== ok) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '600',
    vary: 'Origin',
  };
}

export async function emitirTokenAdm(env: Env, login: string, nowMs: number, gid?: number) {
  const iat = Math.floor(nowMs / 1000);
  const claims = { sub: `adm:${login.toLowerCase()}`, plan: 'free' as const, iat, exp: iat + ADM_TTL_S, aud: AUD_ADM, ...(gid !== undefined ? { gid } : {}) };
  return { token: await signJwt(claims, env.JWT_SECRET), expiraEm: claims.exp * 1000 };
}

/** Login do ADM dono do token, ou null (assinatura, validade, finalidade ou lista de logins inválidas). Tirar o login da lista derruba o token. */
export async function loginDoToken(env: Env, token: string, nowMs: number): Promise<string | null> {
  const c = await verifyJwt(token, env.JWT_SECRET, nowMs);
  if (!c || c.aud !== AUD_ADM || !c.sub.startsWith('adm:')) return null;
  const login = c.sub.slice(4);
  return adminPermitido(env, login, c.gid) ? login : null; // tirar login/id da lista derruba o token
}

export async function admDoPedido(env: Env, request: Request, nowMs: number): Promise<string | null> {
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  return m ? loginDoToken(env, m[1], nowMs) : null;
}

/** `state` do OAuth: JWT curto assinado com nonce (impede /callback forjado). */
export async function emitirState(env: Env, nowMs: number): Promise<string> {
  const iat = Math.floor(nowMs / 1000);
  const nonce = b64urlEncode(crypto.getRandomValues(new Uint8Array(12)));
  await env.KV.put(`admstate:${nonce}`, '1', { expirationTtl: STATE_TTL_S });
  return signJwt({ sub: `state:${nonce}`, plan: 'free', iat, exp: iat + STATE_TTL_S, aud: AUD_STATE }, env.JWT_SECRET);
}
export async function stateValido(env: Env, state: string, nowMs: number): Promise<boolean> {
  const c = await verifyJwt(state, env.JWT_SECRET, nowMs);
  if (!c || c.aud !== AUD_STATE || !c.sub.startsWith('state:')) return false;
  const nonce = c.sub.slice('state:'.length);
  if (!/^[A-Za-z0-9_-]{16}$/.test(nonce)) return false;
  const key = `admstate:${nonce}`;
  if ((await env.KV.get(key)) !== '1') return false;
  await env.KV.delete(key);
  return true;
}
