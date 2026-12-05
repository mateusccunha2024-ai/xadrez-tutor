import type { Env } from '../types';
import { RITMOS, type Ritmo } from './protocol';

export { RITMOS, FRASES } from './protocol';

export const TEMPO: Record<Ritmo, { base: number; inc: number }> = {
  '1+0': { base: 60_000, inc: 0 },
  '3+2': { base: 180_000, inc: 2_000 },
  '5+0': { base: 300_000, inc: 0 },
  '10+0': { base: 600_000, inc: 0 },
  '15+10': { base: 900_000, inc: 10_000 },
  '30+0': { base: 1_800_000, inc: 0 },
};

export const isRitmo = (v: unknown): v is Ritmo => typeof v === 'string' && (RITMOS as string[]).includes(v);

export const CONECTAR_MS = 60_000; // tempo para os dois entrarem na partida nova
export const ABANDONO_MS = 60_000; // desconectado por mais que isso = abandono
export const LIMPEZA_MS = 30 * 24 * 3600_000; // partida terminada some do servidor depois de 30 dias
export const MAX_FRASES = 20;
export const FRASE_INTERVALO_MS = 2_000;
export const MAX_OFERTAS_EMPATE = 3;

export const agora = (env: Env): number => (env.clock ?? Date.now)();
