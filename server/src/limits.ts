import type { CounterOp } from './counter';
import { permissoesEfetivas, type Permissoes, type PermissoesEfetivas } from './economia/carteira';
import type { Env, Plan } from './types';
import { dayKey, intVar } from './util';

export function dailyLimit(env: Env, plan: Plan): number {
  return plan === 'premium' ? intVar(env.PREMIUM_DAILY, 100) : intVar(env.FREE_DAILY, 5);
}

/** Chama o Durable Object contador `name` (uma instância por chave; operações atômicas). */
export async function counterOp(env: Env, name: string, body: CounterOp): Promise<{ ok: boolean; value: number }> {
  const stub = env.COUNTERS.get(env.COUNTERS.idFromName(name));
  const res = await stub.fetch('https://counter/', { method: 'POST', body: JSON.stringify(body) });
  return (await res.json()) as { ok: boolean; value: number };
}

/** Limite por IP/minuto: Rate Limiting nativo (se houver binding) + contador atômico no DO. */
export async function ipRateLimit(env: Env, ip: string, bucket: string, max: number, nowMs: number): Promise<boolean> {
  // O limitador nativo é uma barreira rápida e aproximada; o DO continua aplicando o limite exato de cada rota.
  if (env.RATE_LIMITER && !(await env.RATE_LIMITER.limit({ key: `${bucket}:${ip}` })).success) return false;
  const r = await counterOp(env, `ip:${bucket}:${ip}:${Math.floor(nowMs / 60_000)}`, { op: 'incr', limit: max, ttl: 180 });
  return r.ok;
}

const DAY_TTL = 172_800;
const quotaName = (sub: string, nowMs: number) => `q:${sub}:${dayKey(nowMs)}`;

/** Consome 1 pergunta do dia (atômico). Retorna {ok, usado}. */
export async function consumeQuota(env: Env, sub: string, limit: number, nowMs: number) {
  const r = await counterOp(env, quotaName(sub, nowMs), { op: 'incr', limit, ttl: DAY_TTL });
  return { ok: r.ok, usado: r.value };
}

export async function refundQuota(env: Env, sub: string, nowMs: number) {
  await counterOp(env, quotaName(sub, nowMs), { op: 'decr' });
}

export async function usedToday(env: Env, sub: string, nowMs: number): Promise<number> {
  return (await counterOp(env, quotaName(sub, nowMs), { op: 'get' })).value;
}

/** Plano grátis: perguntas por IP/dia (atrás de NAT/CGNAT pode ser compartilhado: padrão generoso, 15). */
export async function consumeIpDaily(env: Env, ip: string, nowMs: number): Promise<boolean> {
  return (await counterOp(env, `ipd:${ip}:${dayKey(nowMs)}`, { op: 'incr', limit: intVar(env.IP_FREE_DAILY, 15, 1), ttl: DAY_TTL })).ok;
}
export async function refundIpDaily(env: Env, ip: string, nowMs: number) {
  await counterOp(env, `ipd:${ip}:${dayKey(nowMs)}`, { op: 'decr' });
}

/** Tetos globais do dia. Grátis desliga primeiro; premium tem teto maior (padrão 5x). */
export function budgetCaps(env: Env, plan: Plan) {
  const calls = intVar(env.DAILY_BUDGET_CALLS, 500, 0);
  const tokens = intVar(env.DAILY_BUDGET_TOKENS, 1_000_000, 0, 10_000_000_000);
  return plan === 'premium'
    ? { calls: intVar(env.DAILY_BUDGET_CALLS_PREMIUM, calls * 5, 0), tokens: intVar(env.DAILY_BUDGET_TOKENS_PREMIUM, tokens * 5, 0, 10_000_000_000) }
    : { calls, tokens };
}

/** Reserva 1 chamada + `tokens` estimados no orçamento global do dia. false = orçamento esgotado para este plano. */
export async function reserveBudget(env: Env, plan: Plan, tokens: number, nowMs: number): Promise<boolean> {
  const cap = budgetCaps(env, plan);
  const day = dayKey(nowMs);
  const c = await counterOp(env, `g:calls:${day}`, { op: 'incr', limit: cap.calls, ttl: DAY_TTL });
  if (!c.ok) return false;
  const t = await counterOp(env, `g:tokens:${day}`, { op: 'incr', by: tokens, limit: cap.tokens, ttl: DAY_TTL });
  if (!t.ok) {
    await counterOp(env, `g:calls:${day}`, { op: 'decr' });
    return false;
  }
  return true;
}

export async function refundBudget(env: Env, tokens: number, nowMs: number) {
  const day = dayKey(nowMs);
  await counterOp(env, `g:calls:${day}`, { op: 'decr' });
  await counterOp(env, `g:tokens:${day}`, { op: 'decr', by: tokens });
}

/** Permissões efetivas de uma conta (ilimitado / premium manual com validade). Sem conta ou sem Durable Object = nada. */
export async function permissoesDaConta(env: Env, contaId: string, nowMs: number): Promise<PermissoesEfetivas> {
  const nenhuma = permissoesEfetivas(undefined, nowMs);
  if (!env.CONTAS || !/^[a-f0-9]{16}$/.test(contaId)) return nenhuma;
  try {
    const r = await env.CONTAS.get(env.CONTAS.idFromName(contaId)).fetch('https://conta/dados', { method: 'POST', body: '{}' });
    if (r.status !== 200) return nenhuma;
    return permissoesEfetivas(((await r.json()) as { permissoes?: Permissoes }).permissoes, nowMs);
  } catch {
    return nenhuma;
  }
}
