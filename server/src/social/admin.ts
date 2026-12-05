import type { Env } from '../types';
import { safeEqual } from '../util';
import type { ContaInfo } from '../online/conta';
import { contaStub } from '../online/jogos';
import { idDaConta } from '../online/nick';
import type { DenunciaSocialRec } from './protocol';
import type { SocRec } from './soc';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const DURACOES: Record<string, number | null> = { '1d': 86_400_000, '7d': 7 * 86_400_000, permanente: null };

async function corpo(request: Request): Promise<Record<string, any> | null> {
  try {
    const t = await request.text();
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

async function contaPorApelido(env: Env, apelido: unknown): Promise<ContaInfo | null> {
  if (typeof apelido !== 'string' || apelido.length < 3 || apelido.length > 40) return null;
  const r = await contaStub(env, await idDaConta(apelido.trim())).fetch('https://conta/dados', post());
  return r.status === 200 ? ((await r.json()) as ContaInfo) : null;
}

/** Moderação social (Bearer ADMIN_SECRET). Devolve null se não for rota admin social; segredo errado = 404 (não revela que existe). */
export async function handleAdminSocial(request: Request, env: Env, cors: Cors, now: number): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!/^\/online\/admin\/(denuncias|suspender|suspensao|conta)/.test(path)) return null;
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!env.ADMIN_SECRET || !m || !(await safeEqual(m[1], env.ADMIN_SECRET))) return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
  const metodo = request.method;
  const ler = async (id: string) => {
    const raw = await env.KV.get(`repsoc:${id}`);
    return raw ? (JSON.parse(raw) as DenunciaSocialRec) : null;
  };

  if (path === '/online/admin/denuncias' && metodo === 'GET') {
    const todas = url.searchParams.get('estado') === 'todas';
    const l = (await env.KV.list?.({ prefix: 'repsoc:', limit: 200 })) ?? { keys: [] };
    const recs = (await Promise.all(l.keys.map(async (k) => JSON.parse((await env.KV.get(k.name)) ?? 'null') as DenunciaSocialRec | null))).filter((x): x is DenunciaSocialRec => !!x);
    const lista = recs
      .filter((r) => todas || !r.resolvida)
      .sort((a, b) => b.em - a.em)
      .map(({ mensagens, ...resto }) => ({ ...resto, totalMensagens: mensagens.length }));
    return resp({ denuncias: lista }, 200, cors);
  }
  const d = /^\/online\/admin\/denuncias\/([\w-]+)(?:\/(resolver)|\/midia\/([a-f0-9]{24}))?$/.exec(path);
  if (d) {
    const rec = await ler(d[1]);
    if (!rec) return resp({ erro: 'Denúncia não encontrada.', codigo: 'nao_encontrado' }, 404, cors);
    if (!d[2] && !d[3] && metodo === 'GET') return resp(rec, 200, cors);
    if (d[3] && metodo === 'GET') {
      if (!env.CHATS) return resp({ codigo: 'social_desativado' }, 503, cors);
      const r = await env.CHATS.get(env.CHATS.idFromName(rec.conversa)).fetch(`https://chat/relatorio-midia?rep=${rec.id}&mid=${d[3]}`);
      const h = new Headers(r.headers);
      for (const [k, v] of Object.entries(cors)) h.set(k, v);
      return new Response(r.body, { status: r.status, headers: h });
    }
    if (d[2] && metodo === 'POST') {
      const b = (await corpo(request)) ?? {};
      rec.resolvida = true;
      rec.resolvidaEm = now;
      if (typeof b.nota === 'string') rec.nota = b.nota.slice(0, 500);
      const resta = Math.max(60, Math.floor((rec.em + 30 * 86_400_000 - now) / 1000));
      await env.KV.put(`repsoc:${rec.id}`, JSON.stringify(rec), { expirationTtl: resta });
      return resp({ ok: true }, 200, cors);
    }
  }
  if (path === '/online/admin/suspender' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.duracao !== 'string' || !(b.duracao in DURACOES)) return resp({ erro: 'Duração inválida.', codigo: 'corpo_invalido' }, 400, cors);
    const c = await contaPorApelido(env, b.apelido);
    if (!c) return resp({ erro: 'Jogador não encontrado.', codigo: 'usuario_inexistente' }, 404, cors);
    const dur = DURACOES[b.duracao];
    const ate = dur === null ? null : now + dur;
    await contaStub(env, c.id).fetch('https://conta/suspender', post({ ate, motivo: b.motivo }));
    // derruba o que estiver aberto: fila, conversas e ligações
    await env.FILA?.get(env.FILA.idFromName('fila')).fetch('https://fila/sair', post({ id: c.id }));
    const s = (await (await contaStub(env, c.id).fetch('https://conta/soc/get', post())).json()) as SocRec;
    if (env.CHATS) for (const cv of s.conversas) await env.CHATS.get(env.CHATS.idFromName(cv.id)).fetch('https://chat/expulsar', post({ id: c.id, motivo: 'suspensa' }));
    return resp({ ok: true, apelido: c.apelido, ate }, 200, cors);
  }
  if (path === '/online/admin/suspensao/remover' && metodo === 'POST') {
    const b = await corpo(request);
    const c = await contaPorApelido(env, b?.apelido);
    if (!c) return resp({ erro: 'Jogador não encontrado.', codigo: 'usuario_inexistente' }, 404, cors);
    await contaStub(env, c.id).fetch('https://conta/suspender', post({ remover: true }));
    return resp({ ok: true }, 200, cors);
  }
  if (path === '/online/admin/conta' && metodo === 'GET') {
    const c = await contaPorApelido(env, url.searchParams.get('apelido'));
    if (!c) return resp({ erro: 'Jogador não encontrado.', codigo: 'usuario_inexistente' }, 404, cors);
    const s = (await (await contaStub(env, c.id).fetch('https://conta/soc/get', post())).json()) as SocRec;
    return resp({ apelido: c.apelido, suspensao: c.suspensao ?? null, maior13: s.maior13 }, 200, cors);
  }
  return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
}
