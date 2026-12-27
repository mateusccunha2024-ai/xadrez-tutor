import type { Env } from '../types';
import { readTextLimited } from '../body';

const MAX_ADMIN_BODY = 64 * 1024;
import type { ContaInfo } from '../online/conta';
import { contaPorApelido as porApelido, contaStub } from '../online/jogos';
import type { DenunciaSocialRec } from './protocol';
import type { SocRec } from './soc';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const DURACOES: Record<string, number | null> = { '1d': 86_400_000, '7d': 7 * 86_400_000, '30d': 30 * 86_400_000, permanente: null };

async function corpo(request: Request): Promise<Record<string, any> | null> {
  try {
    const t = await readTextLimited(request, MAX_ADMIN_BODY);
    if (t === null) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

async function contaPorApelido(env: Env, apelido: unknown): Promise<ContaInfo | null> {
  if (typeof apelido !== 'string' || apelido.length < 3 || apelido.length > 40) return null;
  return porApelido(env, apelido);
}

/**
 * Moderação social. NÃO autentica: quem chama (`/admin/v2/moderacao/*`, já com o JWT de ADM conferido) é responsável.
 * `path` é o caminho lógico (`/online/admin/denuncias`, `/suspender`, `/suspensao/remover`, `/conta`). Devolve null se não for rota de moderação.
 */
export async function handleAdminSocial(request: Request, env: Env, cors: Cors, now: number, path: string): Promise<Response | null> {
  const url = new URL(request.url);
  if (!/^\/online\/admin\/(denuncias|suspender|suspensao|conta)/.test(path)) return null;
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
      const b = await corpo(request);
      if (!b) return resp({ erro: 'Corpo inválido ou acima do limite permitido.', codigo: 'corpo_invalido' }, 400, cors);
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
    const motivo = typeof b.motivo === 'string' ? b.motivo.trim() : '';
    if (motivo.length < 3) return resp({ erro: 'Escreva o motivo (pelo menos 3 letras).', codigo: 'motivo_obrigatorio' }, 400, cors);
    const c = await contaPorApelido(env, b.apelido);
    if (!c) return resp({ erro: 'Jogador não encontrado.', codigo: 'usuario_inexistente' }, 404, cors);
    const dur = DURACOES[b.duracao];
    const ate = dur === null ? null : now + dur;
    await contaStub(env, c.id).fetch('https://conta/suspender', post({ ate, motivo }));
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
