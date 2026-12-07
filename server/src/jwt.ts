import type { Plan } from './types';
import { b64urlDecode, b64urlEncode, enc } from './util';

export interface Claims {
  sub: string; // "i:<installId>" (grátis) ou "p:<hash da compra>" (premium)
  plan: Plan;
  iat: number; // segundos
  exp: number;
  /** Finalidade do token (ADM v2 usa 'adm' e 'adm-state'); tokens do professor não têm. */
  aud?: string;
  /** ADM v2: id numérico do GitHub de quem entrou. */
  gid?: number;
}

async function hmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

export async function signJwt(claims: Claims, secret: string): Promise<string> {
  if (secret.length < 32) throw new Error('JWT_SECRET curto demais (use 32+ caracteres)');
  const head = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64urlEncode(JSON.stringify(claims));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret, 'sign'), enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64urlEncode(sig)}`;
}

/** Retorna as claims ou null (assinatura, alg, formato ou validade inválidos). */
export async function verifyJwt(token: string, secret: string, nowMs: number): Promise<Claims | null> {
  if (secret.length < 32 || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
    if (header?.alg !== 'HS256') return null; // bloqueia "none" e troca de algoritmo
    const ok = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret, 'verify'),
      b64urlDecode(parts[2]),
      enc.encode(`${parts[0]}.${parts[1]}`),
    );
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
    if (typeof c?.sub !== 'string' || (c.plan !== 'free' && c.plan !== 'premium')) return null;
    if (typeof c.exp !== 'number' || typeof c.iat !== 'number' || c.exp * 1000 <= nowMs) return null;
    return c as Claims;
  } catch {
    return null;
  }
}
