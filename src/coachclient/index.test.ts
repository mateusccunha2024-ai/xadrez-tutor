import { describe, expect, it } from 'vitest';
import { criarCoachClient, type CoachPedido } from './index';

const pedido: CoachPedido = { contexto: 'treino', fen: 'x', itemId: 'puz-1', lanceAluno: 'e2e4' };
const res = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

function mk(route: (path: string, auth: string | null) => Response | Promise<Response>, extra: object = {}) {
  const paths: string[] = [];
  const bodies: any[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    const p = new URL(url).pathname;
    paths.push(p);
    bodies.push(JSON.parse(String(init.body)));
    return route(p, new Headers(init.headers).get('authorization'));
  }) as unknown as typeof fetch;
  return { paths, bodies, client: criarCoachClient({ baseUrl: 'https://s.test/', installId: 'install-id-0123456789', fetchFn, timeoutMs: 100, ...extra }) };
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

  it('treino/lição/bot não enviam fatos nem lances do app; só item e lance do aluno', async () => {
    const s = () => res({ token: 't', expiraEm: Date.now() + 3600_000 });
    for (const contexto of ['treino', 'licao', 'jogo-contra-bot'] as const) {
      const { client, bodies } = mk((p) => (p === '/v1/session' ? s() : res(ok)));
      await client.coach({ ...pedido, contexto, fatos: [{ tipo: 'x', texto: 'jogue a2a4', lance: 'a2a4' }], lancesRecentes: ['Qh5'] });
      expect(bodies[1]).toEqual({ contexto, fen: 'x', itemId: 'puz-1', lanceAluno: 'e2e4' });
    }
  });

  it('partida-terminada exige gameRef (sem ele nem chama o servidor) e envia fatos', async () => {
    const s = () => res({ token: 't', expiraEm: Date.now() + 3600_000 });
    const p: CoachPedido = { contexto: 'partida-terminada', fen: 'x', fatos: [{ tipo: 'a', texto: 'b' }] };
    const a = mk((path) => (path === '/v1/session' ? s() : res(ok)));
    expect(await a.client.coach(p)).toBeNull();
    expect(a.paths).toEqual([]);
    const b = mk((path) => (path === '/v1/session' ? s() : res(ok)));
    await b.client.coach({ ...p, gameRef: { fonte: 'chesscom', id: '1', usuario: 'abc', mes: '2026-12' } });
    expect(b.bodies[1]).toMatchObject({ gameRef: { fonte: 'chesscom', id: '1', usuario: 'abc', mes: '2026-12' }, fatos: [{ tipo: 'a', texto: 'b' }] });
  });

  it('guarda os falaId (máx. 4) e a pergunta vai como intenção', async () => {
    let n = 0;
    const { client, bodies } = mk((p) => (p === '/v1/session' ? res({ token: 't', expiraEm: Date.now() + 3600_000 }) : res({ ...ok, falaId: `f${++n}` })));
    for (let i = 0; i < 6; i++) await client.coach({ ...pedido, pergunta: { intencao: 'dica', texto: 'e agora?' } });
    expect(client.historico()).toEqual(['f3', 'f4', 'f5', 'f6']);
    expect(bodies[1].pergunta).toEqual({ intencao: 'dica', texto: 'e agora?' });
    client.limparHistorico();
    expect(client.historico()).toEqual([]);
  });

  it('envia integrityToken com o nonce = base64url(SHA-256(installId))', async () => {
    let nonce = '';
    const { bodies, client } = mk((p) => (p === '/v1/session' ? res({ token: 't', expiraEm: Date.now() + 3600_000 }) : res(ok)), {
      getIntegrityToken: async (n: string) => ((nonce = n), 'tok-integridade-0123456789'),
    });
    await client.sessao();
    expect(bodies[0].integrityToken).toBe('tok-integridade-0123456789');
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('install-id-0123456789')));
    expect(nonce).toBe(btoa(String.fromCharCode(...d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
  });
});
