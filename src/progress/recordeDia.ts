/**
 * Recorde pessoal de XP num dia (Ciclo de retenção 1). Competição consigo mesmo, sem comparar com ninguém.
 * Avisa no máximo 1 vez por dia, só quando passa um recorde que já existia (o 1º dia não conta como recorde).
 */
export const RECORDE_KEY = 'xt.recordeXp';
export interface Recorde { melhor: number; avisado: string }
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function lerRecorde(s: KV): Recorde {
  try { const o = JSON.parse(s.getItem(RECORDE_KEY) ?? 'null') as Partial<Recorde> | null; if (o && typeof o.melhor === 'number') return { melhor: o.melhor, avisado: typeof o.avisado === 'string' ? o.avisado : '' }; } catch { /* corrompido */ }
  return { melhor: 0, avisado: '' };
}

/** Atualiza o recorde com o XP de hoje. `anterior` vem preenchido só quando é hora de comemorar. */
export function checarRecorde(r: Recorde, dia: string, xpHoje: number): { estado: Recorde; anterior: number | null } {
  if (xpHoje <= r.melhor) return { estado: r, anterior: null };
  const comemora = r.melhor > 0 && r.avisado !== dia;
  return { estado: { melhor: xpHoje, avisado: comemora ? dia : r.avisado }, anterior: comemora ? r.melhor : null };
}
