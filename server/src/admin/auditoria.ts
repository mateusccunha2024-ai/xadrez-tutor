/** Auditoria do ADM v2: toda ação de escrita vira uma chave no KV (`audit:<tempo invertido>:<aleatório>`, a mais nova primeiro). */
import type { Env } from '../types';
import { b64urlEncode } from '../util';

export interface RegistroAuditoria {
  em: number;
  quem: string;
  alvo: string;
  acao: string;
  antes?: unknown;
  depois?: unknown;
}
const TETO = 9_999_999_999_999;
const TTL_S = 400 * 86_400;

export async function auditar(env: Env, quem: string, alvo: string, acao: string, antes: unknown, depois: unknown, now: number): Promise<void> {
  const rec: RegistroAuditoria = { em: now, quem, alvo, acao, antes, depois };
  const chave = `audit:${String(TETO - now).padStart(13, '0')}:${b64urlEncode(crypto.getRandomValues(new Uint8Array(6)))}`;
  await env.KV.put(chave, JSON.stringify(rec), { expirationTtl: TTL_S });
}

export async function listarAuditoria(env: Env, limite: number, cursor?: string): Promise<{ registros: RegistroAuditoria[]; proximo: string | null }> {
  const l = (await env.KV.list?.({ prefix: 'audit:', limit: limite, cursor })) ?? { keys: [] as { name: string }[] };
  const registros = (await Promise.all(l.keys.map(async (k) => {
    try { return JSON.parse((await env.KV.get(k.name)) ?? 'null') as RegistroAuditoria | null; } catch { return null; }
  }))).filter((r): r is RegistroAuditoria => !!r);
  return { registros, proximo: l.list_complete === false ? (l.cursor ?? null) : null };
}
