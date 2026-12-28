import { STUN, type IceServerConfig } from './protocol';
import type { Env } from '../types';

const TTL_SECONDS = 24 * 60 * 60;
const FALLBACK: IceServerConfig[] = [{ urls: STUN }];

/** Gera credenciais TURN efêmeras no servidor. A chave de longa duração nunca sai do Worker. */
export async function gerarIceServers(env: Pick<Env, 'TURN_KEY_ID' | 'TURN_KEY_API_TOKEN'>, fetcher: typeof fetch = fetch): Promise<IceServerConfig[]> {
  const keyId = env.TURN_KEY_ID?.trim();
  const key = env.TURN_KEY_API_TOKEN?.trim();
  if (!keyId || !key) return FALLBACK;
  try {
    const response = await fetcher(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: TTL_SECONDS, customIdentifier: 'metchess' }),
    });
    if (!response.ok) return FALLBACK;
    const payload = await response.json() as { iceServers?: unknown };
    if (!Array.isArray(payload.iceServers)) return FALLBACK;
    const servers = payload.iceServers.filter((item): item is IceServerConfig => {
      if (!item || typeof item !== 'object') return false;
      const s = item as Record<string, unknown>;
      const urls = typeof s.urls === 'string' ? [s.urls] : Array.isArray(s.urls) ? s.urls : [];
      if (!urls.length || !urls.every((u) => typeof u === 'string')) return false;
      const hasTurn = urls.some((u) => (u as string).startsWith('turn:') || (u as string).startsWith('turns:'));
      return !hasTurn || (typeof s.username === 'string' && typeof s.credential === 'string');
    });
    const hasTurn = servers.some((s) => (Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => u.startsWith('turn:') || u.startsWith('turns:')));
    return hasTurn ? servers : FALLBACK;
  } catch {
    // Falha do serviço TURN não deve derrubar o chat nem a sinalização; STUN permanece como fallback.
    return FALLBACK;
  }
}
