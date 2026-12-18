/** Rotas do app para a aba Rankings (autenticadas como /online/*). Nada pessoal sai daqui: só apelido, avatar de catálogo, título e pontos. */
import { contaStub } from '../online/jogos';
import { counterOp } from '../limits';
import type { ContaInfo } from '../online/conta';
import type { Env } from '../types';
import type { SocRec } from '../social/soc';
import { CATEGORIAS, PERIODOS, type Categoria, type Periodo } from './pontos';
import { rankingStub } from './ranking';
import { agora } from '../online/config';
import { diaBR } from '../economia/catalogo';
import { torneioAtual } from '../torneio/torneio';
import { GOLD_PROBLEMA, conferirSolucao, diaValido, lancesDoJogador, problemaDoDia } from '../problema/problema';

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
  // POST /online/ranking/parabens {apelido}: parabéns a um amigo (reciprocidade). 1 por amigo por semana, 10 por dia.
  if (path === '/online/ranking/parabens' && request.method === 'POST') {
    let b: { apelido?: unknown } | null = null;
    try { b = (await request.json()) as { apelido?: unknown }; } catch { b = null; }
    if (!b || typeof b.apelido !== 'string') return resp({ erro: 'Pedido inválido.', codigo: 'corpo_invalido' }, 400, cors);
    const s = (await (await contaStub(env, eu.id).fetch('https://conta/soc/get', post({}))).json()) as SocRec;
    const amigo = (s.amigos ?? []).find((a) => a.apelido.toLowerCase() === (b!.apelido as string).toLowerCase());
    if (!amigo) return resp({ erro: 'Só dá para dar parabéns a amigos.', codigo: 'nao_amigo' }, 403, cors);
    const now = Date.now();
    const sem = Math.floor(now / (7 * 86_400_000));
    if (!(await counterOp(env, `parabens:${eu.id}:${amigo.id}:${sem}`, { op: 'incr', limit: 1, ttl: 8 * 86_400 })).ok) return resp({ erro: 'Você já deu parabéns a esse amigo nesta semana.', codigo: 'ja_deu' }, 409, cors);
    if (!(await counterOp(env, `parabens:${eu.id}:${Math.floor(now / 86_400_000)}`, { op: 'incr', limit: 10, ttl: 2 * 86_400 })).ok) return resp({ erro: 'Calma! Muitos parabéns hoje.', codigo: 'muitas_requisicoes' }, 429, cors);
    await contaStub(env, amigo.id).fetch('https://conta/rank/parabens', post({ de: eu.apelido }));
    return resp({ ok: true }, 200, cors);
  }
  // GET /online/ranking/problema: problema do dia (id) + ranking dos mais rápidos + a sua posição
  if (path === '/online/ranking/problema' && request.method === 'GET') {
    const dia = diaBR(agora(env));
    const r = await st.fetch('https://ranking/problema/ver', post({ dia, id: eu.id }));
    return resp({ ...((await r.json()) as object), id: problemaDoDia(dia).id }, r.status, cors);
  }
  // POST /online/ranking/problema/comecar: o relógio do servidor começa a contar (só na 1ª vez do dia)
  if (path === '/online/ranking/problema/comecar' && request.method === 'POST') {
    const dia = diaBR(agora(env));
    // quem o ADM tirou dos rankings não leva o apelido (conta no total, sem nome)
    const perfil = eu.rankOcultoAdm ? {} : { ap: eu.apelido, ...(eu.avatar?.startsWith('p:') ? { av: eu.avatar } : {}), ...(eu.titulo ? { ti: eu.titulo } : {}) };
    const r = await st.fetch('https://ranking/problema/comecar', post({ dia, id: eu.id, ...perfil }));
    return resp({ ...((await r.json()) as object), dia }, r.status, cors);
  }
  // POST /online/ranking/problema/terminar {dia, lances}: confere a solução, grava o tempo e paga o Gold da 1ª vez
  if (path === '/online/ranking/problema/terminar' && request.method === 'POST') {
    let b: { dia?: unknown; lances?: unknown } | null = null;
    try { b = (await request.json()) as { dia?: unknown; lances?: unknown }; } catch { b = null; }
    if (!b || !diaValido(b.dia) || !Array.isArray(b.lances) || b.lances.length > 12) return resp({ erro: 'Pedido inválido.', codigo: 'corpo_invalido' }, 400, cors);
    const hoje = diaBR(agora(env));
    const ontem = diaBR(agora(env) - 86_400_000);
    if (b.dia !== hoje && b.dia !== ontem) return resp({ erro: 'Esse problema já acabou. Abra o de hoje.', codigo: 'dia_errado' }, 409, cors);
    if (!(await counterOp(env, `problema:${eu.id}:${b.dia}`, { op: 'incr', limit: 30, ttl: 2 * 86_400 })).ok) return resp({ erro: 'Calma! Muitas tentativas hoje.', codigo: 'muitas_requisicoes' }, 429, cors);
    const p = problemaDoDia(b.dia);
    if (!conferirSolucao(p, b.lances)) return resp({ erro: 'Essa não é a solução.', codigo: 'solucao_errada' }, 400, cors);
    const r = await st.fetch('https://ranking/problema/terminar', post({ dia: b.dia, id: eu.id, n: lancesDoJogador(p) }));
    const j = (await r.json()) as { ms?: number; novo?: boolean; codigo?: string };
    if (!r.ok) {
      const erro = j.codigo === 'rapido_demais' ? 'Rápido demais para valer no ranking.' : 'Abra o problema de novo para o tempo contar.';
      return resp({ erro, codigo: j.codigo ?? 'erro' }, r.status, cors);
    }
    let saldo: number | null = null;
    if (j.novo) {
      const c = await contaStub(env, eu.id).fetch('https://conta/eco/creditar', post({ n: GOLD_PROBLEMA, motivo: `problema:${b.dia}` }));
      saldo = ((await c.json()) as { saldo?: number }).saldo ?? null;
    }
    const v = await st.fetch('https://ranking/problema/ver', post({ dia: b.dia, id: eu.id }));
    return resp({ ms: j.ms, novo: !!j.novo, gold: j.novo ? GOLD_PROBLEMA : 0, saldo, visao: await v.json() }, 200, cors);
  }
  // GET /online/ranking/torneio: torneio relâmpago de agora (ou o próximo) e o último que acabou
  if (path === '/online/ranking/torneio' && request.method === 'GET') {
    const r = await st.fetch('https://ranking/torneio/ver', post({ id: eu.id }));
    return resp(await r.json(), r.status, cors);
  }
  // POST /online/ranking/torneio/entrar: entra no torneio de agora ou no próximo
  if (path === '/online/ranking/torneio/entrar' && request.method === 'POST') {
    const perfil = eu.rankOcultoAdm ? {} : { ap: eu.apelido, ...(eu.avatar?.startsWith('p:') ? { av: eu.avatar } : {}), ...(eu.titulo ? { ti: eu.titulo } : {}) };
    const r = await st.fetch('https://ranking/torneio/entrar', post({ id: eu.id, ...perfil }));
    if (r.status === 409) return resp({ erro: 'A hora do torneio já acabou. Entre no próximo.', codigo: 'torneio_fechado', proximo: torneioAtual(agora(env) + 3_600_000).id }, 409, cors);
    return resp(await r.json(), r.status, cors);
  }
  // POST /online/ranking/torneio/bau: baú dos 3 primeiros do último torneio (1 vez)
  if (path === '/online/ranking/torneio/bau' && request.method === 'POST') {
    const r = await st.fetch('https://ranking/torneio/bau', post({ id: eu.id }));
    const j = (await r.json()) as { ok?: boolean; bau?: string; pos?: number; torneio?: string };
    if (!j.ok) return resp({ erro: 'Não há baú do torneio para pegar.', codigo: 'sem_bau' }, 409, cors);
    const c = await contaStub(env, eu.id).fetch('https://conta/eco/torneio/bau', post({ bau: j.bau }));
    const cj = (await c.json()) as { baus?: unknown };
    return resp({ bau: j.bau, pos: j.pos, torneio: j.torneio, baus: cj.baus ?? null }, 200, cors);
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
