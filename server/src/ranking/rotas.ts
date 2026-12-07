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

/** 1º 150, 2º 100, 3º 75 moedas; +25% por divisão acima de Peão. */
export const moedasBauLiga = (pos: number, div: number): number => Math.round(([150, 100, 75][pos - 1] ?? 50) * (1 + 0.25 * Math.max(0, div)));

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
  // GET /online/liga: sua divisão, seu grupo da semana e o resultado da semana passada
  if (path === '/online/ranking/liga' && request.method === 'GET') {
    const r = await st.fetch('https://ranking/liga', post({ id: eu.id }));
    return resp(await r.json(), r.status, cors);
  }
  // POST /online/ranking/liga/bau: baú do top 3 da semana passada (1 vez); moedas crescem com a divisão
  if (path === '/online/ranking/liga/bau' && request.method === 'POST') {
    const r = await st.fetch('https://ranking/liga/bau', post({ id: eu.id }));
    const j = (await r.json()) as { ok?: boolean; semana?: string; pos?: number; div?: number };
    if (!j.ok) return resp({ erro: 'Não há baú da liga para abrir.', codigo: 'sem_bau' }, 409, cors);
    const moedas = moedasBauLiga(j.pos ?? 3, j.div ?? 0);
    const c = await contaStub(env, eu.id).fetch('https://conta/eco/creditar', post({ n: moedas, motivo: `liga:${j.semana}` }));
    const cj = (await c.json()) as { saldo?: number };
    return resp({ moedas, saldo: cj.saldo ?? null, pos: j.pos }, 200, cors);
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
