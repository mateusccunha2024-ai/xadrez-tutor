import { ipRateLimit } from '../limits';
import type { Deps, Env } from '../types';
import { corsAdmin, origemSiteAdm } from './auth';
import { handleOAuth } from './oauth';
import { handleAdminV2 } from './v2';

const SEC = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const nao = (cors: Record<string, string>) => new Response(JSON.stringify({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8', ...SEC, ...cors } });

/** Tudo em /admin/*: login com GitHub e /admin/v2/*. CORS só para a origem de ADMIN_SITE_URL. */
export async function handleAdmin(request: Request, env: Env, deps: Deps, ip: string): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const origin = request.headers.get('origin');
  const cors = corsAdmin(origin, env);
  // outra origem (navegador) não conversa com o ADM: nem descobre que existe
  if (origin && origin !== origemSiteAdm(env)) return nao({});
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...SEC, ...cors } });
  if (!(await ipRateLimit(env, ip, 'admin', 120, deps.now()))) {
    return new Response(JSON.stringify({ erro: 'Muitas requisições.', codigo: 'muitas_requisicoes' }), { status: 429, headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': '60', ...SEC, ...cors } });
  }
  try {
    const oauth = await handleOAuth(request, env, deps, path);
    if (oauth) return oauth;
    if (path === '/admin/v2' || path.startsWith('/admin/v2/')) return await handleAdminV2(request, env, deps, cors, path);
    return nao(cors);
  } catch {
    return new Response(JSON.stringify({ erro: 'Erro interno.', codigo: 'erro_interno' }), { status: 500, headers: { 'content-type': 'application/json; charset=utf-8', ...SEC, ...cors } });
  }
}
