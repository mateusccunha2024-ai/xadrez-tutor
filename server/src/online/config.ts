import type { Env } from '../types';
import { diasDoRitmo, parseRitmo, RITMOS, type Ritmo } from './protocol';

export { RITMOS, FRASES } from './protocol';

export const DIA_MS = 24 * 3600_000;
/** base/inc em ms (a partir de "X+Y"); `dias` > 0 = diária (prazo por lance, sem relógio correndo). */
export function tempoDe(r: Ritmo): { base: number; inc: number; dias: number } {
  const dias = diasDoRitmo(r);
  if (dias) return { base: dias * DIA_MS, inc: 0, dias };
  const p = parseRitmo(r) ?? { baseMin: 5, incSeg: 0 };
  return { base: p.baseMin * 60_000, inc: p.incSeg * 1000, dias: 0 };
}
export const TEMPO = Object.fromEntries(RITMOS.map((r) => [r, tempoDe(r)])) as Record<Ritmo, { base: number; inc: number; dias: number }>;

export const isRitmo = (v: unknown): v is Ritmo => typeof v === 'string' && (RITMOS as string[]).includes(v);

/** Partida ao vivo: quem é da vez e passa este tempo sem jogar encerra a partida (não vale para diárias). */
export const INATIVIDADE_MS = 60_000;
export const CONECTAR_MS = 60_000; // tempo para os dois entrarem na partida nova
export const ABANDONO_MS = 60_000; // desconectado por mais que isso = abandono
export const LIMPEZA_MS = 30 * 24 * 3600_000; // partida terminada some do servidor depois de 30 dias
export const REENVIO_MS = 60_000; // resultado que não chegou à conta: tenta de novo a cada 1 min
export const REENVIO_MAX = 60; // ... por até ~1 h
/** Desafios: no máximo 1 a cada 5 s por conta (o chat não tem limite). */
export const DESAFIO_INTERVALO_MS = 5_000;
export const MAX_FRASES = 20;
export const FRASE_INTERVALO_MS = 2_000;
/** Chat livre na partida (só amigos 13+): máximo por jogador e intervalo mínimo. */
export const MAX_TEXTOS = 120;
export const TEXTO_INTERVALO_MS = 1_000;
export const MAX_FIGURINHAS = 40;
export const FIGURINHA_INTERVALO_MS = 3_000;
export const MAX_OFERTAS_EMPATE = 3;

export const agora = (env: Env): number => (env.clock ?? Date.now)();
