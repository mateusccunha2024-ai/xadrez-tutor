/**
 * Perfil do aluno e rating estimado.
 *
 * Método: Elo com K variável (mais simples e previsível que Glicko-2 para poucas partidas):
 *  - K = 40 nas primeiras 30 partidas (calibração rápida)
 *  - K = 20 depois disso
 *  - K = 10 para rating >= 2400
 * Esperado E = 1 / (1 + 10^((adv - eu)/400)); novo = eu + K * (resultado - E). Piso de 100.
 */
export interface Profile {
  id: string;
  nome: string;
  criadoEm: number; // ms epoch
  ratingEstimado: number;
  /** Rating estimado pelo teste de nível. */
  nivelInicial: number;
  /** Partidas contadas no rating. */
  partidas: number;
}

export type GameResult = 0 | 0.5 | 1; // derrota, empate, vitória (do ponto de vista do aluno)

export const MIN_RATING = 100;

export function newProfile(nome: string, nivelInicial: number, ratingEstimado = nivelInicial, criadoEm = 0, id = 'me'): Profile {
  return { id, nome, criadoEm, ratingEstimado, nivelInicial, partidas: 0 };
}

export function kFactor(partidas: number, rating: number): number {
  if (rating >= 2400) return 10;
  return partidas < 30 ? 40 : 20;
}

export function updateRating(profile: Profile, result: GameResult, opponentRating: number): Profile {
  if (result !== 0 && result !== 0.5 && result !== 1) throw new Error('resultado inválido');
  if (!Number.isFinite(opponentRating)) throw new Error('rating do adversário inválido');
  const expected = 1 / (1 + 10 ** ((opponentRating - profile.ratingEstimado) / 400));
  const k = kFactor(profile.partidas, profile.ratingEstimado);
  const novo = Math.max(MIN_RATING, Math.round(profile.ratingEstimado + k * (result - expected)));
  return { ...profile, ratingEstimado: novo, partidas: profile.partidas + 1 };
}
