import { askCoach, estimateTokens } from './coach';
import { allowedOrigins, corsHeaders } from './cors';
import { signJwt, verifyJwt, type Claims } from './jwt';
import { signFala, verifyFala } from './history';
import { processarEstornos } from './economia/estorno';
import { checkIntegrity } from './integrity';
import { consumeIpDaily, consumeQuota, dailyLimit, ipRateLimit, permissoesDaConta, refundBudget, refundIpDaily, refundQuota, reserveBudget, usedToday } from './limits';
import { RECHECK_MS, premiumStillActive, readRecord, verifyWithGoogle, type PurchaseRecord } from './play';
import { verifyGameRef } from './fairplay';
import { handleAdmin } from './admin';
import { handleOnline, autenticarToken } from './online/routes';
import type { Deps, Env, Plan } from './types';
import { FALLBACK, parseCoachRequest } from './validate';
import { intVar, safeEqual, sha256Hex } from './util';
import { validarEnvio, gravar as gravarMetricas } from './metricas';
import { readTextLimited } from './body';

const MAX_BODY = 32 * 1024;
const SESSION_TTL_S = 12 * 3600;
const INSTALL_RE = /^[A-Za-z0-9_-]{16,64}$/;
const TOKEN_RE = /^[\w.\-]{10,1000}$/;
const PRODUCT_RE = /^[\w.\-]{1,100}$/;

export { Counter } from './counter';
export { Conta } from './online/conta';
export { Game } from './online/game';
export { Fila } from './online/fila';
export { Chat } from './social/chat';
export { Ranking } from './ranking/ranking';
export { Mercado } from './economia/mercado-do';
export { Trocas } from './economia/trocas-do';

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
  const text = await readTextLimited(request, MAX_BODY);
  if (text === null) return json({ erro: 'corpo_grande' }, 413);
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

/**
 * Resolve o plano real. `p:` = compra na Google (reconsultada se a checagem tiver >1h); `c:` = permissões da conta
 * (`ilimitado` = sem cota nem limite do plano grátis; `premiumAte` no futuro = premium), relidas a cada pergunta.
 */
async function effectivePlan(env: Env, deps: Deps, claims: Claims): Promise<{ plan: Plan; ilimitado: boolean }> {
  if (claims.sub.startsWith('c:')) {
    const p = await permissoesDaConta(env, claims.sub.slice(2), deps.now());
    return { plan: p.ilimitado || p.premium ? 'premium' : 'free', ilimitado: p.ilimitado };
  }
  if (claims.plan !== 'premium' || !claims.sub.startsWith('p:')) return { plan: 'free', ilimitado: false };
  return { plan: (await premiumStillActive(env, deps, `purchase:${claims.sub.slice(2)}`)) ? 'premium' : 'free', ilimitado: false };
}

async function handleSession(request: Request, env: Env, deps: Deps, cors: Record<string, string>): Promise<Response> {
  const body = await readJson(request);
  if (body instanceof Response) return withCors(body, cors);
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.installId !== 'string' || !INSTALL_RE.test(b.installId)) return json({ erro: 'install_id_invalido' }, 400, cors);

  let sub = `i:${b.installId}`;
  let plan: Plan = 'free';
  let ilimitado = false;
  // Conta do jogo online (opcional): permissões da conta (ilimitado / premium manual) valem no professor
  if (b.contaToken !== undefined) {
    // token de conta ausente/vencido: segue como grátis (não bloqueia o professor)
    const conta = typeof b.contaToken === 'string' ? await autenticarToken(env, b.contaToken) : null;
    const p = conta ? await permissoesDaConta(env, conta.id, deps.now()) : null;
    if (conta && p && (p.ilimitado || p.premium)) {
      sub = `c:${conta.id}`;
      plan = 'premium';
      ilimitado = p.ilimitado;
    }
  }
  if (plan === 'free' && (b.purchaseToken !== undefined || b.productId !== undefined)) {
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
  if (plan === 'free' && env.REQUIRE_INTEGRITY === 'true') {
    const ig = await checkIntegrity(env, deps, b.installId, b.integrityToken);
    if (!ig.ok) return json({ erro: ig.erro }, ig.status, cors);
  }
  const { token, expiraEm } = await issueToken(env, deps, sub, plan);
  const limite = dailyLimit(env, plan);
  return json({ token, plan, expiraEm, limiteDia: ilimitado ? null : limite, ...(ilimitado ? { ilimitado: true } : {}), usadoHoje: await usedToday(env, sub, deps.now()) }, 200, cors);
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

async function handleCoach(request: Request, env: Env, deps: Deps, cors: Record<string, string>, ip: string): Promise<Response> {
  const auth = request.headers.get('authorization') ?? '';
  const m = /^Bearer (\S+)$/.exec(auth);
  const claims = m ? await verifyJwt(m[1], env.JWT_SECRET, deps.now()) : null;
  if (!claims || claims.aud) return json({ erro: 'nao_autorizado' }, 401, cors); // token de ADM/estado não vale aqui

  const body = await readJson(request);
  if (body instanceof Response) return withCors(body, cors);
  const parsed = parseCoachRequest(body);
  if (!parsed.ok) return json({ erro: parsed.erro }, parsed.status, cors);
  const req = parsed.req;

  // Histórico: só falas anteriores do próprio professor (ids assinadas pelo servidor, do mesmo usuário).
  if (req.historicoIds?.length) {
    const hist: { papel: 'professor'; texto: string }[] = [];
    for (const id of req.historicoIds) {
      const texto = await verifyFala(env.JWT_SECRET, claims.sub, id, deps.now());
      if (texto) hist.push({ papel: 'professor', texto });
    }
    req.historicoConversa = hist;
  }

  // Fair Play: partida-terminada só com gameRef verificável (chess.com: API pública).
  if (req.contexto === 'partida-terminada') {
    const v = await verifyGameRef(env, deps, req);
    if (!v.ok) return json({ erro: v.erro }, v.status, cors);
  }

  const { plan, ilimitado } = await effectivePlan(env, deps, claims);
  const limite = dailyLimit(env, plan);
  const now = deps.now();
  // ilimitado: sem cota diária e sem os limites do plano grátis (por IP); o teto global de gasto (premium) continua valendo
  const q = ilimitado ? { ok: true, usado: 0 } : await consumeQuota(env, claims.sub, limite, now);
  if (!q.ok) return json({ erro: 'limite_diario', limiteDia: limite, plan }, 429, cors);

  const refunds: (() => Promise<void>)[] = ilimitado ? [] : [() => refundQuota(env, claims.sub, now)];
  const undo = async () => {
    for (const f of refunds) await f();
  };
  if (plan === 'free') {
    if (!(await consumeIpDaily(env, ip, now))) {
      await undo();
      return json({ erro: 'limite_diario_ip', plan }, 429, cors);
    }
    refunds.push(() => refundIpDaily(env, ip, now));
  }
  const est = estimateTokens(req, env);
  if (!(await reserveBudget(env, plan, est, now))) {
    await undo();
    return json({ erro: 'orcamento_diario_esgotado', plan }, 503, { ...cors, 'retry-after': '3600' });
  }
  refunds.push(() => refundBudget(env, est, now));

  const model = plan === 'free' ? env.COACH_MODEL_FREE || 'claude-haiku-5-5' : env.COACH_MODEL || 'claude-sonnet-5-5';
  const out = await askCoach(req, model, env, deps);
  if (out === 'upstream_error') {
    await undo();
    return json({ ...FALLBACK, erro: 'professor_indisponivel' }, 502, cors);
  }
  if (!out.fallback) out.falaId = await signFala(env.JWT_SECRET, claims.sub, out.fala, deps.now());
  return json({ ...out, plan, restantesHoje: ilimitado ? null : Math.max(0, limite - q.usado) }, 200, cors);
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

/** IPv6: agrupa pelo prefixo /64 (um aparelho gira dentro do /64 inteiro). */
function ipKey(ip: string): string {
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}

function withCors(res: Response, cors: Record<string, string>): Response {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

async function handleMetricas(request: Request, env: Env, deps: Deps, cors: Record<string, string>): Promise<Response> {
  const txt = await readTextLimited(request, 8_000);
  if (txt === null) return json({ erro: 'grande_demais' }, 413, cors);
  let corpo: unknown;
  try { corpo = JSON.parse(txt); } catch { return json({ erro: 'invalido' }, 400, cors); }
  const linhas = validarEnvio(corpo, deps.now());
  if (!linhas) return json({ erro: 'invalido' }, 400, cors);
  await gravarMetricas(env, linhas);
  return new Response(null, { status: 204, headers: { ...SEC_HEADERS, ...cors } });
}

export async function handle(request: Request, env: Env, deps: Deps = defaultDeps): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  // ADM v2 (login com GitHub e /admin/v2/*): CORS próprio, só a origem do site de ADM
  if (url.pathname.startsWith('/admin/')) return handleAdmin(request, env, deps, ipKey(request.headers.get('cf-connecting-ip') ?? 'desconhecido'));
  const cors = corsHeaders(origin, env);
  if (origin && !allowedOrigins(env).includes(origin)) return json({ erro: 'origem_nao_permitida' }, 403);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...SEC_HEADERS, ...cors } });
  if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true }, 200, cors);
  const ip = ipKey(request.headers.get('cf-connecting-ip') ?? 'desconhecido');
  if (url.pathname.startsWith('/online/')) {
    try {
      return await handleOnline(request, env, deps, cors, ip);
    } catch {
      return json({ erro: 'Erro interno.', codigo: 'erro_interno' }, 500, cors);
    }
  }
  if (request.method !== 'POST') return json({ erro: 'nao_encontrado' }, 404, cors);

  const perMin = intVar(env.IP_PER_MINUTE, 20, 1, 1000);
  const sensitive = url.pathname === '/v1/session' || url.pathname === '/v1/purchase/verify';
  if (!(await ipRateLimit(env, ip, sensitive ? 'auth' : url.pathname === '/v1/coach' ? 'coach' : 'other', sensitive ? Math.min(10, perMin) : perMin, deps.now()))) {
    return json({ erro: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  try {
    switch (url.pathname) {
      case '/v1/coach':
        return await handleCoach(request, env, deps, cors, ip);
      case '/v1/session':
        return await handleSession(request, env, deps, cors);
      case '/v1/purchase/verify':
        return await handleVerify(request, env, deps, cors);
      case '/v1/rtdn':
        return await handleRtdn(request, url, env, deps);
      case '/v1/metricas':
        return await handleMetricas(request, env, deps, cors);
      default:
        return json({ erro: 'nao_encontrado' }, 404, cors);
    }
  } catch {
    return json({ erro: 'erro_interno' }, 500, cors); // sem detalhes internos
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
  // estornos da Play (Cron Trigger do wrangler.toml); sem credencial da Play não faz nada
  scheduled: async (_evento: unknown, env: Env) => {
    const r = await processarEstornos(env, defaultDeps);
    console.log('estornos', JSON.stringify(r));
  },
};
