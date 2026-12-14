/**
 * Rating entre amigos (desafio por código, desafio a um amigo e revanche): salvaguardas contra "farm" de rating.
 * - No máximo MAX_VALENDO_PAR_DIA partidas valendo por par de jogadores por dia (UTC). Da seguinte em diante a partida vira amistosa.
 * - Partida combinada que acaba antes de LANCES_MIN_DESAFIO meios-lances (mate combinado, desistência, abandono, tempo, empate) não mexe no rating.
 * A fila (adversário aleatório) não entra nessas regras.
 */
import type { Env } from '../types';
import { counterOp } from '../limits';
import { dayKey } from '../util';
import type { GameState } from './game-core';

export const MAX_VALENDO_PAR_DIA = 3;
/** 20 meios-lances = cada um jogou 10 lances. */
export const LANCES_MIN_DESAFIO = 20;
const TTL_PAR = 172_800; // 2 dias

/** Chave do contador do par (a ordem dos jogadores não importa). */
export function chavePar(a: string, b: string, nowMs: number): string {
  const [x, y] = a < b ? [a, b] : [b, a];
  return `par:${x}:${y}:${dayKey(nowMs)}`;
}

/** Reserva uma partida valendo para o par hoje (atômico). false = limite do dia já atingido. */
export async function reservarValendo(env: Env, a: string, b: string, nowMs: number): Promise<boolean> {
  return (await counterOp(env, chavePar(a, b, nowMs), { op: 'incr', limit: MAX_VALENDO_PAR_DIA, ttl: TTL_PAR })).ok;
}

/** Devolve a vaga (partida abortada ou curta demais para valer). `criadoEm` acha o dia certo. */
export async function devolverValendo(env: Env, a: string, b: string, criadoEm: number): Promise<void> {
  await counterOp(env, chavePar(a, b, criadoEm), { op: 'decr' });
}

/** Partida combinada encerrada antes do mínimo de lances (qualquer motivo, menos abortada): não vale rating (puro). */
export function curtaSemRating(s: Pick<GameState, 'desafio' | 'lances' | 'fim'>): boolean {
  return !!s.desafio && !!s.fim && s.fim.motivo !== 'abortada' && s.lances.length < LANCES_MIN_DESAFIO;
}

/** A partida termina valendo rating? */
export function valeRating(s: Pick<GameState, 'valendo' | 'desafio' | 'lances' | 'fim'>): boolean {
  // inatividade antes de haver resposta: empate, sem mexer no rating
  return s.valendo && !curtaSemRating(s) && !(s.fim?.motivo === 'inatividade' && s.lances.length < 2);
}
