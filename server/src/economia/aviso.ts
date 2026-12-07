import type { Env } from '../types';

export const CHAVE_AVISO = 'aviso:v1';
export interface Aviso { texto: string; ate: number; em: number }

/** Aviso global vigente (ou null). Guardado no KV pelo ADM; some sozinho depois da validade. */
export async function lerAviso(env: Pick<Env, 'KV'>, now: number): Promise<{ texto: string; ate: number } | null> {
  try {
    const raw = await env.KV.get(CHAVE_AVISO);
    if (!raw) return null;
    const a = JSON.parse(raw) as Aviso;
    if (typeof a.texto !== 'string' || typeof a.ate !== 'number' || a.ate <= now) return null;
    return { texto: a.texto, ate: a.ate };
  } catch {
    return null;
  }
}
