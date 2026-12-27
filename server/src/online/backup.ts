import type { Env } from '../types';
import { safeEqual } from '../util';
import { readTextLimited } from '../body';

const MAX_BACKUP_BODY = 2 * 1024 * 1024;

/**
 * Backup e restauração do servidor (para trocar de conta Cloudflare). Só com Bearer ADMIN_SECRET.
 * Lotes pequenos: o plano grátis permite ~50 subpedidos por chamada.
 */
type Cors = Record<string, string>;
const resp = (d: unknown, status: number, cors: Cors) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
const LOTE = 40;

export async function handleBackup(request: Request, env: Env, cors: Cors): Promise<Response | null> {
  const url = new URL(request.url);
  const p = url.pathname;
  if (!p.startsWith('/online/admin/backup/') && !p.startsWith('/online/admin/restaurar/')) return null;
  // backup (só lê) = ADMIN_SECRET; restauração (sobrescreve) = RESTORE_SECRET, cadastrado só durante uma migração e apagado depois
  const segredo = p.startsWith('/online/admin/restaurar/') ? segredoRestauracao(env) : env.ADMIN_SECRET;
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!segredo || !m || !(await safeEqual(m[1], segredo))) return resp({ codigo: 'nao_encontrado' }, 404, cors);
  let b: any = {};
  if (request.method === 'POST') {
    const raw = await readTextLimited(request, MAX_BACKUP_BODY);
    if (raw === null) return resp({ codigo: 'corpo_grande' }, 413, cors);
    try { b = raw ? JSON.parse(raw) : {}; } catch { return resp({ codigo: 'corpo_invalido' }, 400, cors); }
  }
  const h = { 'x-backup': segredo };
  const dump = async (stub: DurableObjectStubLike) => (await stub.fetch('https://do/_backup', { method: 'POST', body: '{}', headers: h })).json();
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string').slice(0, LOTE) : []) as string[];

  if (p === '/online/admin/backup/contas') {
    // ids: ids hex dos objetos (da API da Cloudflare)
    const out: Record<string, unknown> = {};
    for (const hex of lista(b.ids)) if (/^[a-f0-9]{32}$/i.test(hex)) out[hex] = await dump(env.CONTAS!.get(env.CONTAS!.idFromString!(hex)));
    return resp({ objetos: out }, 200, cors);
  }
  if (p === '/online/admin/backup/chats') {
    const out: Record<string, unknown> = {};
    for (const nome of lista(b.nomes)) if (/^[a-f0-9]{24}$/.test(nome)) out[nome] = await dump(env.CHATS!.get(env.CHATS!.idFromName(nome)));
    return resp({ chats: out }, 200, cors);
  }
  if (p === '/online/admin/backup/kv') {
    const l = await env.KV.list!({ limit: LOTE, cursor: url.searchParams.get('cursor') || undefined } as any) as any;
    const chaves = await Promise.all(l.keys.map(async (k: any) => ({ nome: k.name, valor: await env.KV.get(k.name), exp: k.expiration ?? null })));
    return resp({ chaves, cursor: l.list_complete ? null : l.cursor }, 200, cors);
  }
  // ---- restauração (na conta nova): {nome, dados} por objeto; kv: {chaves:[{nome,valor,exp}]} ----
  if (p === '/online/admin/restaurar/conta' || p === '/online/admin/restaurar/chat') {
    const ns = p.endsWith('/conta') ? env.CONTAS! : env.CHATS!;
    let n = 0;
    for (const o of (Array.isArray(b.objetos) ? b.objetos : []).slice(0, LOTE)) {
      if (typeof o?.nome !== 'string' || !o.dados || !(p.endsWith('/conta') ? /^[a-f0-9]{16}$/i.test(o.nome) : /^[a-f0-9]{24}$/.test(o.nome))) continue;
      await ns.get(ns.idFromName(o.nome)).fetch('https://do/_restaurar', { method: 'POST', body: JSON.stringify(o.dados), headers: h });
      n++;
    }
    return resp({ ok: n }, 200, cors);
  }
  if (p === '/online/admin/restaurar/kv') {
    const agora = Date.now() / 1000;
    let n = 0;
    for (const k of (Array.isArray(b.chaves) ? b.chaves : []).slice(0, LOTE)) {
      if (typeof k?.nome !== 'string' || k.nome.length < 1 || k.nome.length > 512 || typeof k.valor !== 'string' || k.valor.length > MAX_BACKUP_BODY) continue;
      if (k.exp && k.exp < agora + 61) continue; // já expirou (ou quase)
      await env.KV.put(k.nome, k.valor, k.exp ? { expirationTtl: Math.floor(k.exp - agora) } : undefined);
      n++;
    }
    return resp({ ok: n }, 200, cors);
  }
  return resp({ codigo: 'nao_encontrado' }, 404, cors);
}
interface DurableObjectStubLike { fetch(url: string, init?: RequestInit): Promise<Response> }

/** Segredo da restauração: só vale com 32+ caracteres e diferente do ADMIN_SECRET (senão a restauração fica desligada). */
export function segredoRestauracao(env: Env): string | null {
  const s = env.RESTORE_SECRET;
  return s && s.length >= 32 && s !== env.ADMIN_SECRET ? s : null;
}

/** Dentro do Durable Object: atende /_backup e /_restaurar (só com o cabeçalho certo). null = não é rota de backup. */
export async function rotaBackupDO(request: Request, storage: any, env: Env): Promise<Response | null> {
  const p = new URL(request.url).pathname;
  if (p !== '/_backup' && p !== '/_restaurar') return null;
  const seg = request.headers.get('x-backup') ?? '';
  const esperado = p === '/_restaurar' ? segredoRestauracao(env) : env.ADMIN_SECRET;
  if (!esperado || !(await safeEqual(seg, esperado))) return new Response('{}', { status: 404 });
  if (p === '/_backup') return new Response(JSON.stringify(await dumpStorage(storage)), { headers: { 'content-type': 'application/json' } });
  const raw = await readTextLimited(request, MAX_BACKUP_BODY);
  if (raw === null) return new Response('{\"codigo\":\"corpo_grande\"}', { status: 413, headers: { 'content-type': 'application/json' } });
  let dados: unknown;
  try { dados = JSON.parse(raw); } catch { return new Response('{\"codigo\":\"corpo_invalido\"}', { status: 400, headers: { 'content-type': 'application/json' } }); }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return new Response('{\"codigo\":\"corpo_invalido\"}', { status: 400, headers: { 'content-type': 'application/json' } });
  await restaurarStorage(storage, dados as Record<string, unknown>);
  return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
}

/** Dentro do Durable Object: todo o storage em JSON (binário vira {__b64}). */
export async function dumpStorage(storage: { list?: (o?: any) => Promise<Map<string, unknown>> }): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  const m = (await storage.list?.()) ?? new Map();
  for (const [k, v] of m) out[k] = paraJson(v);
  return out;
}
export async function restaurarStorage(storage: { put(k: string, v: unknown): Promise<void> }, dados: Record<string, unknown>): Promise<void> {
  for (const [k, v] of Object.entries(dados)) await storage.put(k, deJson(v));
}
function paraJson(v: unknown): unknown {
  if (v instanceof ArrayBuffer) v = new Uint8Array(v);
  if (v instanceof Uint8Array) { let s = ''; for (let i = 0; i < v.length; i += 0x8000) s += String.fromCharCode(...v.subarray(i, i + 0x8000)); return { __b64: btoa(s) }; }
  if (Array.isArray(v)) return v.map(paraJson);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, paraJson(x)]));
  return v;
}
function deJson(v: unknown): unknown {
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof (v as any).__b64 === 'string' && Object.keys(v).length === 1) return Uint8Array.from(atob((v as any).__b64), (c) => c.charCodeAt(0));
  if (Array.isArray(v)) return v.map(deJson);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deJson(x)]));
  return v;
}
