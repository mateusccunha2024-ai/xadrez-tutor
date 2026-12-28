import { describe, expect, it, vi } from 'vitest';
import { STUN } from '../src/social/protocol';
import { gerarIceServers } from '../src/social/turn';

describe('gerarIceServers', () => {
  it('mantém STUN como fallback quando TURN não está configurado', async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(gerarIceServers({}, fetcher)).resolves.toEqual([{ urls: STUN }]);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('gera credenciais temporárias no servidor e devolve apenas iceServers ao cliente', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ iceServers: [
      { urls: ['stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'temporario', credential: 'credencial-temporaria' },
    ] }), { status: 201, headers: { 'content-type': 'application/json' } }));
    const result = await gerarIceServers({ TURN_KEY_ID: 'key-id', TURN_KEY_API_TOKEN: 'segredo-nao-devolvido' }, fetcher);
    expect(fetcher).toHaveBeenCalledOnce();
    const call = fetcher.mock.calls[0]!;
    const [url, init] = call;
    expect(String(url)).toContain('/turn/keys/key-id/credentials/generate-ice-servers');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer segredo-nao-devolvido');
    expect(JSON.parse(String(init?.body))).toMatchObject({ ttl: 86400, customIdentifier: 'metchess' });
    expect(result).toHaveLength(2);
    expect(JSON.stringify(result)).not.toContain('segredo-nao-devolvido');
  });
  it('usa fallback quando o serviço TURN falha ou retorna resposta inválida', async () => {
    const failed = vi.fn<typeof fetch>().mockResolvedValue(new Response('indisponível', { status: 503 }));
    await expect(gerarIceServers({ TURN_KEY_ID: 'a', TURN_KEY_API_TOKEN: 'b' }, failed)).resolves.toEqual([{ urls: STUN }]);
    const invalid = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ iceServers: [{ urls: ['stun:only.example'] }] }));
    await expect(gerarIceServers({ TURN_KEY_ID: 'c', TURN_KEY_API_TOKEN: 'd' }, invalid)).resolves.toEqual([{ urls: STUN }]);
  });
});
