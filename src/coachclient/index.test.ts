import { describe, expect, it } from 'vitest';
import { criarCoachClient, type CoachPedido } from './index';

const pedido: CoachPedido = { contexto: 'treino', fen: 'x', lancesRecentes: [], fatos: [] };
const res = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

function mk(route: (path: string, auth: string | null) => Response | Promise<Response>) {
  const paths: string[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    const p = new URL(url).pathname;
    paths.push(p);
    return route(p, new Headers(init.headers).get('authorization'));
  }) as unknown as typeof fetch;
  return { paths, client: criarCoachClient({ baseUrl: 'https://s.test/', installId: 'install-id-0123456789', fetchFn, timeoutMs: 100 }) };
}
const ok = { fala: 'Oi', setas: [], lancesCitados: [] };

describe('coachclient', () => {
  it('abre sessão, reaproveita o token e devolve a resposta', async () => {
    const { client, paths } = mk((p) => (p === '/v1/session' ? res({ token: 't1', expiraEm: Date.now() + 3600_000 }) : res(ok)));
    expect((await client.coach(pedido))?.fala).toBe('Oi');
    await client.coach(pedido);
    expect(paths).toEqual(['/v1/session', '/v1/coach', '/v1/coach']);
  });
  it('renova o token após 401', async () => {
    let n = 0;
    const { client } = mk((p, a) => (p === '/v1/session' ? res({ token: `t${++n}`, expiraEm: Date.now() + 3600_000 }) : a === 'Bearer t2' ? res(ok) : res({}, 401)));
    expect(await client.coach(pedido)).not.toBeNull();
  });
  it('null em erro, limite diário, fallback do servidor e contexto ao vivo', async () => {
    const s = () => res({ token: 't', expiraEm: Date.now() + 3600_000 });
    expect(await mk((p) => (p === '/v1/session' ? s() : res({ erro: 'limite_diario' }, 429))).client.coach(pedido)).toBeNull();
    expect(await mk((p) => (p === '/v1/session' ? s() : res({ ...ok, fallback: true }))).client.coach(pedido)).toBeNull();
    const live = mk((p) => (p === '/v1/session' ? s() : res(ok)));
    expect(await live.client.coach({ ...pedido, contexto: 'chesscom-ao-vivo' as any })).toBeNull();
    expect(live.paths).toEqual([]);
  });
  it('null sem rede e com timeout', async () => {
    const boom = criarCoachClient({ baseUrl: 'https://s.test', installId: 'install-id-0123456789', fetchFn: (async () => { throw new Error('offline'); }) as any });
    expect(await boom.coach(pedido)).toBeNull();
    const slow = criarCoachClient({
      baseUrl: 'https://s.test', installId: 'install-id-0123456789', timeoutMs: 20,
      fetchFn: ((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('abort'))))) as any,
    });
    expect(await slow.coach(pedido)).toBeNull();
  });
});
