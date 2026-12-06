// Mapa de calor das casas onde o aluno mais erra (casa de destino do lance errado). Só no aparelho.

export const CHAVE_ERROS = 'xt.erros.casas';
export const MAX_ERROS = 300;

interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
const valida = (s: unknown): s is string => typeof s === 'string' && /^[a-h][1-8]$/.test(s);

/** Acrescenta uma casa e mantém só os últimos `max` erros. */
export function addErro(lista: string[], casa: string, max = MAX_ERROS): string[] {
  if (!valida(casa)) return lista;
  const n = [...lista, casa];
  return n.length > max ? n.slice(n.length - max) : n;
}

export function contarErros(lista: string[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const s of lista) if (valida(s)) c[s] = (c[s] ?? 0) + 1;
  return c;
}

/** 0..1 relativo à casa mais errada. */
export function intensidade(n: number, max: number): number {
  return max > 0 && n > 0 ? Math.min(1, n / max) : 0;
}

function kvPadrao(): KV | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function lerErros(kv: KV | null = kvPadrao()): string[] {
  try {
    const j = JSON.parse(kv?.getItem(CHAVE_ERROS) ?? '[]');
    return Array.isArray(j) ? j.filter(valida).slice(-MAX_ERROS) : [];
  } catch { return []; }
}

/** Registra o erro na casa de destino. Nunca lança. */
export function registrarErro(casa: string, kv: KV | null = kvPadrao()): void {
  if (!kv || !valida(casa)) return;
  try { kv.setItem(CHAVE_ERROS, JSON.stringify(addErro(lerErros(kv), casa))); } catch { /* cota cheia */ }
}
