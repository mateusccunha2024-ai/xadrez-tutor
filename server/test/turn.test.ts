import { describe, expect, it } from 'vitest';
import { gerarIceServers } from '../src/social/turn';
import type { Env } from '../src/types';

describe('Cloudflare TURN credentials', () => {
  it('does not call Cloudflare when the TURN key is not configured', async () => {
    const fetcher = async () => { throw new Error('must not call network'); };
    expect(await gerarIceServers({} as Env, fetcher)).toBeUndefined();
  });

  it('generates short-lived credentials and returns only Cloudflare ICE endpoints', async () => {
    let url = '';
    let init: RequestInit | undefined;
    const fetcher = async (input: RequestInfo | URL, options?: RequestInit) => {
      url = String(input); init = options;
      return new Response(JSON.stringify({ iceServers: [
        { urls: ['stun:stun.cloudflare.com:3478'], },
        { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'short-user', credential: 'short-pass' },
        { urls: ['turn:attacker.invalid:3478?transport=udp'], username: 'bad', credential: 'bad' },
      ] }), { status: 201 });
    };
    const result = await gerarIceServers({ TURN_KEY_ID: 'key/id', TURN_KEY_API_TOKEN: 'secret-value' } as Env, fetcher);
    expect(url).toBe('https://rtc.live.cloudflare.com/v1/turn/keys/key%2Fid/credentials/generate-ice-servers');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer secret-value');
    expect(JSON.parse(String(init?.body))).toEqual({ ttl: 86400 });
    expect(result).toEqual([
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'short-user', credential: 'short-pass' },
    ]);
  });

  it('falls back safely when Cloudflare rejects the key', async () => {
    const result = await gerarIceServers({ TURN_KEY_ID: 'id', TURN_KEY_API_TOKEN: 'wrong' } as Env,
      async () => new Response('forbidden', { status: 403 }));
    expect(result).toBeUndefined();
  });
});
