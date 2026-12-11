import { afterEach, describe, expect, it, vi } from 'vitest';
import { req, REQ_TIMEOUT_MS, SocialError } from './api';

describe('social/api req', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('rede pendurada: aborta depois do tempo-limite e vira "Sem conexão"', async () => {
    vi.useFakeTimers();
    let sinal: AbortSignal | undefined;
    vi.stubGlobal('fetch', (_u: string, o: RequestInit) => new Promise((_ok, falhar) => {
      sinal = o.signal ?? undefined;
      sinal?.addEventListener('abort', () => falhar(new Error('abortado')));
    }));
    const p = req('GET', '/online/social/estado', 'tok').catch((e) => e);
    await vi.advanceTimersByTimeAsync(REQ_TIMEOUT_MS + 10);
    const e = await p;
    expect(sinal?.aborted).toBe(true);
    expect(e).toBeInstanceOf(SocialError);
    expect((e as SocialError).status).toBe(0);
  });

  it('resposta normal: devolve o corpo e não aborta', async () => {
    let sinal: AbortSignal | undefined;
    vi.stubGlobal('fetch', async (_u: string, o: RequestInit) => { sinal = o.signal ?? undefined; return new Response(JSON.stringify({ ok: 1 }), { status: 200 }); });
    expect(await req('GET', '/x', 'tok')).toEqual({ ok: 1 });
    expect(sinal?.aborted).toBe(false);
  });
});
