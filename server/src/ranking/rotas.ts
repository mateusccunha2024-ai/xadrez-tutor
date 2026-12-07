/** Rotas do app para a aba Rankings (autenticadas como /online/*). Nada pessoal sai daqui: só apelido, avatar de catálogo, título e pontos. */
import { contaStub } from '../online/jogos';
import type { ContaInfo } from '../online/conta';
import type { Env } from '../types';
import type { SocRec } from '../social/soc';
import { CATEGORIAS, PERIODOS, type Categoria, type Periodo } from './pontos';
import { rankingStub } from './ranking';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export async function handleRanking(request: Request, env: Env, cors: Cors, eu: ContaInfo): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith('/online/ranking')) return null;
  const st = rankingStub(env);
  if (!st) return resp({ erro: 'Rankings indisponíveis.', codigo: 'ranking_desativado' }, 503, cors);

  // GET /online/ranking?cat=jogador&periodo=semana&escopo=todos|amigos
  if (path === '/online/ranking' && request.method === 'GET') {
    const cat = (url.searchParams.get('cat') ?? 'jogador') as Categoria;
    const periodo = (url.searchParams.get('periodo') ?? 'semana') as Periodo;
    if (!CATEGORIAS.includes(cat) || !PERIODOS.includes(periodo)) return resp({ erro: 'Pedido inválido.', codigo: 'corpo_invalido' }, 400, cors);
    let ids: string[] | undefined;
    if (url.searchParams.get('escopo') === 'amigos') {
      const s = (await (await contaStub(env, eu.id).fetch('https://conta/soc/get', post({}))).json()) as SocRec;
      ids = [eu.id, ...(s.amigos ?? []).map((a) => a.id)];
    }
    const r = await st.fetch('https://ranking/ver', post({ cat, periodo, eu: eu.id, ids }));
    const estado = await (await contaStub(env, eu.id).fetch('https://conta/rank/estado', post({}))).json();
    return resp({ ...((await r.json()) as object), voce: estado }, r.status, cors);
  }
  // POST /online/ranking/aparecer {aparecer:boolean}
  if (path === '/online/ranking/aparecer' && request.method === 'POST') {
    let b: { aparecer?: unknown } | null = null;
    try { b = (await request.json()) as { aparecer?: unknown }; } catch { b = null; }
    if (!b || typeof b.aparecer !== 'boolean') return resp({ erro: 'Pedido inválido.', codigo: 'corpo_invalido' }, 400, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/rank/aparecer', post({ aparecer: b.aparecer }));
    return resp(await r.json(), r.status, cors);
  }
  return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
}
