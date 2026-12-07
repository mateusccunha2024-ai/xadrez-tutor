import type { Deps, Env } from './types';
import { b64urlEncode, decryptStr, enc, encryptStr, sha256Hex } from './util';

export interface PurchaseRecord {
  productId: string;
  state: string;
  expiry: number; // ms
  active: boolean;
  checkedAt: number; // ms
  installs: string[]; // até MAX_INSTALLS aparelhos por compra
  tokEnc?: string; // purchaseToken cifrado (AES-GCM) para reconsultar a Google a cada >1h
}

export const MAX_INSTALLS = 3;
export const RECHECK_MS = 60 * 60 * 1000;
/** Se a Google estiver fora do ar, um premium já verificado vale no máximo isto sem nova checagem. */
export const OUTAGE_GRACE_MS = 6 * 60 * 60 * 1000;
export const PUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
export const INTEGRITY_SCOPE = 'https://www.googleapis.com/auth/playintegrity';

export type VerifyResult =
  | { ok: true; rec: PurchaseRecord; key: string }
  | { ok: false; status: number; erro: string };

interface ServiceAccount { client_email: string; private_key: string; token_uri?: string }

function pemToDer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

/** Access token OAuth da service account (JWT RS256 via WebCrypto), com cache no KV. */
export async function getGoogleAccessToken(env: Env, deps: Deps, scope: string = PUBLISHER_SCOPE): Promise<string | null> {
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) return null;
  const cacheKey = scope === PUBLISHER_SCOPE ? 'google:access_token' : 'google:access_token:integrity';
  const cached = await env.KV.get(cacheKey);
  if (cached) return cached;
  let sa: ServiceAccount;
  try {
    sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
    if (!sa.client_email || !sa.private_key) return null;
  } catch {
    return null;
  }
  const iat = Math.floor(deps.now() / 1000);
  const aud = 'https://oauth2.googleapis.com/token'; // fixo: não confia no token_uri do JSON
  const head = b64urlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64urlEncode(
    JSON.stringify({ iss: sa.client_email, scope, aud, iat, exp: iat + 3600 }),
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${head}.${claim}`));
  const assertion = `${head}.${claim}.${b64urlEncode(sig)}`;
  const res = await deps.fetch(aud, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) return null;
  const ttl = Math.max(60, Math.min((j.expires_in ?? 3600) - 300, 3300));
  await env.KV.put(cacheKey, j.access_token, { expirationTtl: ttl });
  return j.access_token;
}

export const purchaseKey = async (token: string) => `purchase:${await sha256Hex(token)}`;

/** Consulta purchases.subscriptionsv2.get e grava o estado no KV. */
export async function verifyWithGoogle(
  env: Env,
  deps: Deps,
  purchaseToken: string,
  productId: string,
  installId: string | null,
): Promise<VerifyResult> {
  const allowed = (env.PRODUCT_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!env.ANDROID_PACKAGE || !allowed.includes(productId)) return { ok: false, status: 400, erro: 'produto_invalido' };
  const access = await getGoogleAccessToken(env, deps);
  if (!access) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };

  const url =
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(env.ANDROID_PACKAGE)}` +
    `/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
  const res = await deps.fetch(url, { headers: { authorization: `Bearer ${access}` } });
  if (res.status === 401) await env.KV.delete('google:access_token');
  if (res.status === 400 || res.status === 404 || res.status === 410) return { ok: false, status: 400, erro: 'compra_invalida' };
  if (!res.ok) return { ok: false, status: 502, erro: 'google_indisponivel' };

  const j = (await res.json()) as {
    subscriptionState?: string;
    /** Presente quando esta compra substitui outra (reassinatura/upgrade; também em membros da Biblioteca da família). */
    linkedPurchaseToken?: string;
    lineItems?: { productId?: string; expiryTime?: string }[];
  };
  const item = (j.lineItems ?? []).find((li) => li.productId === productId);
  if (!item) return { ok: false, status: 400, erro: 'compra_invalida' };
  const expiry = Date.parse(item.expiryTime ?? '');
  const state = j.subscriptionState ?? 'UNKNOWN';
  const now = deps.now();
  const active =
    Number.isFinite(expiry) &&
    expiry > now &&
    // CANCELED/EXPIRED/REVOKED/ON_HOLD/PAUSED => grátis imediatamente (cancelou = perde o premium na hora).
    (state === 'SUBSCRIPTION_STATE_ACTIVE' || state === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD');

  const key = await purchaseKey(purchaseToken);
  const prev = await readRecord(env, key);
  const installs = prev?.installs ?? [];
  // Reassinatura/upgrade: a compra anterior deixa de valer; herda os aparelhos e o token antigo não dá mais premium.
  if (typeof j.linkedPurchaseToken === 'string' && j.linkedPurchaseToken && j.linkedPurchaseToken !== purchaseToken) {
    const oldKey = await purchaseKey(j.linkedPurchaseToken);
    const old = await readRecord(env, oldKey);
    if (old) {
      for (const i of old.installs) if (!installs.includes(i) && installs.length < MAX_INSTALLS) installs.push(i);
      await env.KV.put(oldKey, JSON.stringify({ ...old, active: false, checkedAt: now }), { expirationTtl: 60 * 60 * 24 * 400 });
    }
  }
  if (installId && !installs.includes(installId)) {
    if (installs.length >= MAX_INSTALLS) return { ok: false, status: 403, erro: 'compra_em_muitos_aparelhos' };
    installs.push(installId);
  }
  const tokEnc = await encryptStr(env.JWT_SECRET, purchaseToken);
  const rec: PurchaseRecord = { productId, state, expiry: Number.isFinite(expiry) ? expiry : 0, active, checkedAt: now, installs, tokEnc };
  await env.KV.put(key, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 400 });
  return { ok: true, rec, key };
}

export async function readRecord(env: Env, key: string): Promise<PurchaseRecord | null> {
  const raw = await env.KV.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PurchaseRecord;
  } catch {
    return null;
  }
}


/**
 * Premium só vale com compra ativa. Se a última checagem tem mais de 1h, reconsulta a Google (com o token
 * guardado cifrado). Google fora do ar: mantém o premium por até OUTAGE_GRACE_MS, depois cai para grátis.
 */
export async function premiumStillActive(env: Env, deps: Deps, key: string): Promise<boolean> {
  const now = deps.now();
  const rec = await readRecord(env, key);
  if (!rec || !rec.active || rec.expiry <= now) return false;
  if (now - rec.checkedAt <= RECHECK_MS) return true;
  const token = rec.tokEnc ? await decryptStr(env.JWT_SECRET, rec.tokEnc) : null;
  if (!token) return false;
  const r = await verifyWithGoogle(env, deps, token, rec.productId, null);
  if (r.ok) return r.rec.active;
  if (r.status === 400) {
    await env.KV.put(key, JSON.stringify({ ...rec, active: false, checkedAt: now }), { expirationTtl: 60 * 60 * 24 * 400 });
    return false;
  }
  return now - rec.checkedAt < OUTAGE_GRACE_MS;
}

export type ConsumivelResult =
  | { ok: true; orderId: string | null; consumida: boolean }
  | { ok: false; status: number; erro: string };

/**
 * Confere na Google Play um produto CONSUMÍVEL (pacote de moedas): purchases.products.get.
 * Só vale `purchaseState` 0 (comprado); cancelado/pendente não credita. Reusa a conta de serviço das assinaturas.
 * Quem garante "uma vez só por token" é o chamador (contador global + lista na conta).
 */
export async function verifyConsumable(env: Env, deps: Deps, purchaseToken: string, productId: string): Promise<ConsumivelResult> {
  if (!env.ANDROID_PACKAGE) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
  const access = await getGoogleAccessToken(env, deps);
  if (!access) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
  const url =
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(env.ANDROID_PACKAGE)}` +
    `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
  const res = await deps.fetch(url, { headers: { authorization: `Bearer ${access}` } });
  if (res.status === 401) await env.KV.delete('google:access_token');
  if (res.status === 400 || res.status === 404 || res.status === 410) return { ok: false, status: 400, erro: 'compra_invalida' };
  if (!res.ok) return { ok: false, status: 502, erro: 'google_indisponivel' };
  const j = (await res.json()) as { purchaseState?: number; consumptionState?: number; orderId?: string; purchaseType?: number };
  if (j.purchaseState !== 0) return { ok: false, status: 400, erro: 'compra_nao_concluida' };
  // purchaseType 0 = compra de teste (licença de teste da Play): só com PLAY_ACEITA_TESTE="1"
  if (j.purchaseType === 0 && env.PLAY_ACEITA_TESTE !== '1') return { ok: false, status: 400, erro: 'compra_de_teste' };
  return { ok: true, orderId: typeof j.orderId === 'string' ? j.orderId : null, consumida: j.consumptionState === 1 };
}

/**
 * Confirma o consumível na Play depois de creditar (senão a Google estorna em 3 dias e as moedas ficariam).
 * Tenta `:consume` e, se a API recusar o método, `:acknowledge`. Devolve false se não conseguiu (o chamador registra e tenta de novo no reenvio).
 * Compra já consumida/confirmada conta como sucesso.
 */
export async function confirmarConsumivel(env: Env, deps: Deps, purchaseToken: string, productId: string): Promise<boolean> {
  try {
    if (!env.ANDROID_PACKAGE) return false;
    const access = await getGoogleAccessToken(env, deps);
    if (!access) return false;
    const base =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(env.ANDROID_PACKAGE)}` +
      `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
    const chamar = (acao: string) => deps.fetch(`${base}:${acao}`, { method: 'POST', headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' }, body: '{}' });
    const r = await chamar('consume');
    if (r.ok) return true;
    if (r.status === 404 || r.status === 405 || r.status === 501) return (await chamar('acknowledge')).ok;
    // 400 = já consumida/confirmada
    return r.status === 400;
  } catch {
    return false;
  }
}
