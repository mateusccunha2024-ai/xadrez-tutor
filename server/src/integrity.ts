import { counterOp } from './limits';
import { getGoogleAccessToken, INTEGRITY_SCOPE } from './play';
import type { Deps, Env } from './types';
import { b64urlEncode, enc, sha256Hex } from './util';

export type IntegrityResult = { ok: true } | { ok: false; status: number; erro: string };

const TOKEN_RE = /^[\w.\-]{20,12000}$/;
const MAX_AGE_MS = 10 * 60_000;
const ATTEST_TTL_S = 30 * 24 * 3600;

/** Nonce que o app deve pedir à Play Integrity: base64url(SHA-256(installId)). Amarra o atestado ao installId. */
export async function expectedNonce(installId: string): Promise<string> {
  return b64urlEncode(await crypto.subtle.digest('SHA-256', enc.encode(installId)));
}

interface Decoded {
  tokenPayloadExternal?: {
    requestDetails?: { requestPackageName?: string; nonce?: string; timestampMillis?: string };
    appIntegrity?: { appRecognitionVerdict?: string; packageName?: string };
    deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
  };
}

/**
 * Sessão grátis com REQUIRE_INTEGRITY=true: exige atestado do aparelho (Play Integrity).
 * Sem token novo, vale um atestado anterior do mesmo installId (30 dias).
 */
export async function checkIntegrity(env: Env, deps: Deps, installId: string, token: unknown): Promise<IntegrityResult> {
  const attKey = `att:${installId}`;
  if (token === undefined || token === null) {
    return (await env.KV.get(attKey)) ? { ok: true } : { ok: false, status: 403, erro: 'integridade_obrigatoria' };
  }
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) return { ok: false, status: 403, erro: 'integridade_invalida' };
  const pkg = env.ANDROID_PACKAGE;
  if (!pkg) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };
  const access = await getGoogleAccessToken(env, deps, INTEGRITY_SCOPE);
  if (!access) return { ok: false, status: 503, erro: 'verificacao_indisponivel' };

  const res = await deps.fetch(`https://playintegrity.googleapis.com/v1/${encodeURIComponent(pkg)}:decodeIntegrityToken`, {
    method: 'POST',
    headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
    body: JSON.stringify({ integrity_token: token }),
  });
  if (res.status === 401) await env.KV.delete('google:access_token:integrity');
  if (res.status >= 500 || res.status === 429) return { ok: false, status: 502, erro: 'google_indisponivel' };
  if (!res.ok) return { ok: false, status: 403, erro: 'integridade_invalida' };

  let p: Decoded['tokenPayloadExternal'];
  try {
    p = ((await res.json()) as Decoded).tokenPayloadExternal;
  } catch {
    return { ok: false, status: 403, erro: 'integridade_invalida' };
  }
  const rd = p?.requestDetails;
  const ts = Number(rd?.timestampMillis);
  const now = deps.now();
  const good =
    p?.appIntegrity?.appRecognitionVerdict === 'PLAY_RECOGNIZED' &&
    p.appIntegrity.packageName === pkg &&
    rd?.requestPackageName === pkg &&
    (p.deviceIntegrity?.deviceRecognitionVerdict ?? []).includes('MEETS_DEVICE_INTEGRITY') &&
    rd?.nonce === (await expectedNonce(installId)) &&
    Number.isFinite(ts) &&
    now - ts < MAX_AGE_MS &&
    ts - now < 60_000;
  if (!good) return { ok: false, status: 403, erro: 'integridade_reprovada' };

  // Token de uso único (atômico): impede reaproveitar o mesmo atestado em vários installIds/chamadas.
  const once = await counterOp(env, `integ:${await sha256Hex(token)}`, { op: 'incr', limit: 1, ttl: 86_400 });
  if (!once.ok) return { ok: false, status: 403, erro: 'integridade_reutilizada' };
  await env.KV.put(attKey, String(now), { expirationTtl: ATTEST_TTL_S });
  return { ok: true };
}
