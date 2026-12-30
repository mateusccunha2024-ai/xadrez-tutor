import type { Env } from '../types';
import type { IceServerConfig } from './protocol';

const ENDPOINT = 'https://rtc.live.cloudflare.com/v1/turn/keys';

/** Gera credenciais temporárias. A chave permanente fica apenas como secret no Worker. */
export async function gerarIceServers(env: Env, fetcher: typeof fetch = fetch): Promise<IceServerConfig[] | undefined> {
  const id = env.TURN_KEY_ID?.trim();
  const segredo = env.TURN_KEY_API_TOKEN?.trim();
  if (!id || !segredo) return undefined;
  try {
    const r = await fetcher(ENDPOINT + '/' + encodeURIComponent(id) + '/credentials/generate-ice-servers', {
      method: 'POST', headers: { authorization: 'Bearer ' + segredo, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: 86_400 }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!r.ok) return undefined;
    const body = await r.json() as { iceServers?: unknown };
    if (!Array.isArray(body.iceServers)) return undefined;
    const saida: IceServerConfig[] = []; let temTurn = false;
    for (const item of body.iceServers) {
      if (!item || typeof item !== 'object') continue;
      const x = item as { urls?: unknown; username?: unknown; credential?: unknown };
      const urls = (Array.isArray(x.urls) ? x.urls : [x.urls]).filter((u): u is string => typeof u === 'string' && /^(?:stun:stun\.cloudflare\.com(?::\d+)?|turns?:turn\.cloudflare\.com(?::\d+)?(?:\?transport=(?:udp|tcp))?)$/i.test(u));
      if (!urls.length) continue;
      const usaTurn = urls.some((u) => /^(?:turn|turns):/i.test(u));
      if (usaTurn && (typeof x.username !== 'string' || typeof x.credential !== 'string')) continue;
      temTurn ||= usaTurn;
      saida.push({ urls: urls.length === 1 ? urls[0] : urls, ...(usaTurn ? { username: x.username as string, credential: x.credential as string } : {}) });
    }
    return temTurn ? saida : undefined;
  } catch { return undefined; }
}