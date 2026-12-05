import { askCoach } from './coach';
import { allowedOrigins, corsHeaders } from './cors';
import { signJwt, verifyJwt, type Claims } from './jwt';
import { consumeQuota, dailyLimit, ipRateLimit, refundQuota, usedToday } from './limits';
import { RECHECK_MS, readRecord, verifyWithGoogle, type PurchaseRecord } from './play';
import type { Deps, Env, Plan } from './types';
import { FALLBACK, parseCoachRequest } from './validate';
import { intVar, safeEqual, sha256Hex } from './util';

const MAX_BODY = 32 * 1024;
const SESSION_TTL_S = 12 * 3600;
const INSTALL_RE = /^[A-Za-z0-9_-]{16,64}$/;
const TOKEN_RE = /^[\w.\-]{10,1000}$/;
const PRODUCT_RE = /^[\w.\-]{1,100}$/;

const defaultDeps: Deps = { fetch: (...a) => fetch(...a), now: () => Date.now() };

const SEC_HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };

function json(data: unknown, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...SEC_HEADERS, ...extra },
  });
}

async function readJson(request: Request): Promise<unknown | Response> {
  const len = Number.parseInt(request.headers.get('content-length') ?? '0', 10);
  if (len > MAX_BODY) return json({ erro: 'corpo_grande' }, 413);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ erro: 'corpo_grande' }, 413);
  try {
    return JSON.parse(text);
  } catch {
    return json({ erro: 'json_invalido' }, 400);
  }
}

async function issueToken(env: Env, deps: Deps, sub: string, plan: Plan) {
  const iat = Math.floor(deps.now() / 1000);
  const claims: Claims = { sub, plan, iat, exp: iat + SESSION_TTL_S };
  return { token: await signJwt(claims, env.JWT_SECRET), expiraEm: claims.exp * 1000 };
}

/** Resolve o plano real: premium só vale enquanto a compra no KV estiver ativa e dentro da validade. */
async function effectivePlan(env: Env, claims: Claims, nowMs: number): Promise<Plan> {
  if (claims.plan !== 'premium' || !claims.sub.startsWith('p:')) return 'free';
  const rec = await readRecord(env, `purchase:${claims.sub.slice(2)}`);
  return rec && rec.active && rec.expiry > nowMs ? 'premium' : 'free';
}

async function handleSession(request: Request, env: Env, deps: Deps, cors: Record<string, string>): Promise<Response> {
  const body = await readJson(request);
  if (body instanceof Response) return withCors(body, cors);
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.installId !== 'string' || !INSTALL_RE.test(b.installId)) return json({ erro: 'install_id_invalido' }, 400, cors);

  let sub = `i:${b.installId}`;
  let plan: Plan = 'free';
  if (b.purchaseToken !== undefined || b.productId !== undefined) {
    if (typeof b.purchaseToken !== 'string' || !TOKEN_RE.test(b.purchaseToken) || typeof b.productId !== 'string' || !PRODUCT_RE.test(b.productId)) {
      return json({ erro: 'compra_invalida' }, 400, cors);
    }
    const r = await resolvePurchase(env, deps, b.purchaseToken, b.productId, b.installId);
    if (!r.ok) return json({ erro: r.erro }, r.status, cors);
    if (r.rec.active) {
      sub = `p:${r.key.slice('purchase:'.length)}`;
      plan = 'premium';
    }
  }
  const { token, expiraEm } = await issueToken(env, deps, sub, plan);
  const limite = dailyLimit(env, plan);
  return json({ token, plan, expiraEm, limiteDia: limite, usadoHoje: await usedToday(env, sub, deps.now()) }, 200, cors);
}

/** Usa o registro em cache (<1h) ou consulta o Google de novo. */
async function resolvePurchase(env: Env, deps: Deps, token: string, productId: string, installId: string | null) {
  const key = `purchase:${await sha256Hex(token)}`;
  const rec = await readRecord(env, key);
  if (rec && rec.productId === productId && rec.active && rec.expiry > deps.now() && deps.now() - rec.checkedAt < RECHECK_MS && (!installId || rec.installs.includes(installId))) {
    return { ok: true as const, rec, key };
  }
  return verifyWithGoogle(env, deps, token, productId, installId);
}

async function handleVerify(request: Request, env: Env, deps: Deps, cors: Record<string, string>): Promise<Response> {
  const body = await readJson(request);
  if (body instanceof Response) return withCors(body, cors);
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.purchaseToken !== 'string' || !TOKEN_RE.test(b.purchaseToken) || typeof b.productId !== 'string' || !PRODUCT_RE.test(b.productId)) {
    return json({ erro: 'compra_invalida' }, 400, cors);
  }
  const installId = typeof b.installId === 'string' && INSTALL_RE.test(b.installId) ? b.installId : null;
  if (!installId) return json({ erro: 'install_id_invalido' }, 400, cors);
  const r = await verifyWithGoogle(env, deps, b.purchaseToken, b.productId, installId);
  if (!r.ok) return json({ erro: r.erro }, r.status, cors);
  const sub = `p:${r.key.slice('purchase:'.length)}`;
  const plan: Plan = r.rec.active ? 'premium' : 'free';
  const { token, expiraEm } = await issueToken(env, deps, plan === 'premium' ? sub : `i:${installId}`, plan);
  return json({ ativo: r.rec.active, estado: r.rec.state, validoAte: r.rec.expiry, plan, token, expiraEm }, 200, cors);
}

async function handleCoach(request: Request, env: Env, deps: Deps, cors: Record<string, string>): Promise<Response> {
  const auth = request.headers.get('authorization') ?? '';
  const m = /^Bearer (\S+)$/.exec(auth);
  const claims = m ? await verifyJwt(m[1], env.JWT_SECRET, deps.now()) : null;
  if (!claims) return json({ erro: 'nao_autorizado' }, 401, cors);

  const body = await readJson(request);
  if (body instanceof Response) return withCors(body, cors);
  const parsed = parseCoachRequest(body);
  if (!parsed.ok) return json({ erro: parsed.erro }, parsed.status, cors);

  const plan = await effectivePlan(env, claims, deps.now());
  const limite = dailyLimit(env, plan);
  const q = await consumeQuota(env, claims.sub, limite, deps.now());
  if (!q.ok) return json({ erro: 'limite_diario', limiteDia: limite, plan }, 429, cors);

  const model = (plan === 'free' && env.COACH_MODEL_FREE) || env.COACH_MODEL || 'claude-sonnet-5-5';
  const out = await askCoach(parsed.req, model, env, deps);
  if (out === 'upstream_error') {
    await refundQuota(env, claims.sub, deps.now());
    return json({ ...FALLBACK, erro: 'professor_indisponivel' }, 502, cors);
  }
  return json({ ...out, plan, restantesHoje: Math.max(0, limite - q.usado) }, 200, cors);
}

/** RTDN (Pub/Sub push): reconsulta a compra e atualiza o KV. Exige RTDN_SECRET. */
async function handleRtdn(request: Request, url: URL, env: Env, deps: Deps): Promise<Response> {
  const secret = url.searchParams.get('secret') ?? '';
  if (!env.RTDN_SECRET || !(await safeEqual(secret, env.RTDN_SECRET))) return json({ erro: 'nao_encontrado' }, 404);
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const data = JSON.parse(atob((body as any).message.data));
    const n = data.subscriptionNotification;
    if (n && typeof n.purchaseToken === 'string' && TOKEN_RE.test(n.purchaseToken) && typeof n.subscriptionId === 'string') {
      const key = `purchase:${await sha256Hex(n.purchaseToken)}`;
      const prev: PurchaseRecord | null = await readRecord(env, key);
      if (prev) await verifyWithGoogle(env, deps, n.purchaseToken, n.subscriptionId, null);
    }
  } catch {
    // mensagem malformada: responde 200 para o Pub/Sub não reenviar para sempre
  }
  return json({ ok: true }, 200);
}

function withCors(res: Response, cors: Record<string, string>): Response {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

export async function handle(request: Request, env: Env, deps: Deps = defaultDeps): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const cors = corsHeaders(origin, env);
  if (origin && !allowedOrigins(env).includes(origin)) return json({ erro: 'origem_nao_permitida' }, 403);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...SEC_HEADERS, ...cors } });
  if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true }, 200, cors);
  if (request.method !== 'POST') return json({ erro: 'nao_encontrado' }, 404, cors);

  const ip = request.headers.get('cf-connecting-ip') ?? 'desconhecido';
  const perMin = intVar(env.IP_PER_MINUTE, 20, 1, 1000);
  const sensitive = url.pathname === '/v1/session' || url.pathname === '/v1/purchase/verify';
  if (!(await ipRateLimit(env, ip, sensitive ? 'auth' : url.pathname === '/v1/coach' ? 'coach' : 'other', sensitive ? Math.min(10, perMin) : perMin, deps.now()))) {
    return json({ erro: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  try {
    switch (url.pathname) {
      case '/v1/coach':
        return await handleCoach(request, env, deps, cors);
      case '/v1/session':
        return await handleSession(request, env, deps, cors);
      case '/v1/purchase/verify':
        return await handleVerify(request, env, deps, cors);
      case '/v1/rtdn':
        return await handleRtdn(request, url, env, deps);
      default:
        return json({ erro: 'nao_encontrado' }, 404, cors);
    }
  } catch {
    return json({ erro: 'erro_interno' }, 500, cors); // sem detalhes internos
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
};
