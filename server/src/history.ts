import { b64urlDecode, b64urlEncode, enc } from './util';

/** Ids de falas do professor, assinadas com HMAC: o cliente só devolve ids, nunca texto livre. */
const TTL_MS = 6 * 3600_000;

async function key(secret: string, usage: 'sign' | 'verify') {
  return crypto.subtle.importKey('raw', enc.encode(`${secret}|fala`), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

export async function signFala(secret: string, sub: string, texto: string, nowMs: number): Promise<string> {
  const body = b64urlEncode(JSON.stringify({ s: sub, t: texto, e: nowMs + TTL_MS }));
  const sig = await crypto.subtle.sign('HMAC', await key(secret, 'sign'), enc.encode(body));
  return `${body}.${b64urlEncode(sig)}`;
}

/** Devolve o texto da fala se a id for autêntica, do mesmo usuário e não expirada. */
export async function verifyFala(secret: string, sub: string, id: unknown, nowMs: number): Promise<string | null> {
  if (typeof id !== 'string' || id.length > 3000) return null;
  const parts = id.split('.');
  if (parts.length !== 2) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(secret, 'verify'), b64urlDecode(parts[1]), enc.encode(parts[0]));
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
    if (c?.s !== sub || typeof c.t !== 'string' || typeof c.e !== 'number' || c.e <= nowMs) return null;
    return c.t;
  } catch {
    return null;
  }
}
