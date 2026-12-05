import type { Env, Plan } from './types';
import { dayKey, intVar } from './util';

export function dailyLimit(env: Env, plan: Plan): number {
  return plan === 'premium' ? intVar(env.PREMIUM_DAILY, 100) : intVar(env.FREE_DAILY, 5);
}

/** Limite por IP/minuto. KV não é atômico: é um freio, não uma garantia (ver README). */
export async function ipRateLimit(env: Env, ip: string, bucket: string, max: number, nowMs: number): Promise<boolean> {
  const key = `ip:${bucket}:${ip}:${Math.floor(nowMs / 60_000)}`;
  const n = Number.parseInt((await env.KV.get(key)) ?? '0', 10) || 0;
  if (n >= max) return false;
  await env.KV.put(key, String(n + 1), { expirationTtl: 120 });
  return true;
}

const quotaKey = (sub: string, nowMs: number) => `q:${sub}:${dayKey(nowMs)}`;

/** Consome 1 pergunta do dia. Retorna {ok, usado}. */
export async function consumeQuota(env: Env, sub: string, limit: number, nowMs: number) {
  const key = quotaKey(sub, nowMs);
  const n = Number.parseInt((await env.KV.get(key)) ?? '0', 10) || 0;
  if (n >= limit) return { ok: false, usado: n };
  await env.KV.put(key, String(n + 1), { expirationTtl: 172_800 });
  return { ok: true, usado: n + 1 };
}

export async function refundQuota(env: Env, sub: string, nowMs: number) {
  const key = quotaKey(sub, nowMs);
  const n = Number.parseInt((await env.KV.get(key)) ?? '0', 10) || 0;
  if (n > 0) await env.KV.put(key, String(n - 1), { expirationTtl: 172_800 });
}

export async function usedToday(env: Env, sub: string, nowMs: number): Promise<number> {
  return Number.parseInt((await env.KV.get(quotaKey(sub, nowMs))) ?? '0', 10) || 0;
}
