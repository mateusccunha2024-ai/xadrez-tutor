/**
 * Pausa saudável (Fase P2). Lógica PURA: conta o tempo de uso contínuo e sugere uma pausa depois de ~40 min.
 * Sem bloquear, sem culpa: o aviso some com um toque e só volta depois de mais 20 min de uso.
 * Ficar 5 min sem mexer no app já conta como pausa e zera a conta.
 */
export const PAUSA_KEY = 'xt.pausa';
export const PAUSA = {
  /** Uso contínuo até a primeira sugestão. */
  limiteMs: 40 * 60_000,
  /** Depois de "continuar", espera este tanto de uso para sugerir de novo. */
  adiarMs: 20 * 60_000,
  /** Intervalo sem interação que já vale como pausa. */
  descansoMs: 5 * 60_000,
} as const;

export interface EstadoPausa {
  /** Início do uso contínuo atual (ms). */
  inicio: number;
  /** Última interação (ms). */
  ultimo: number;
  /** Próxima sugestão a partir deste instante (ms). */
  proxima: number;
}

export const novoEstado = (agora: number): EstadoPausa => ({ inicio: agora, ultimo: agora, proxima: agora + PAUSA.limiteMs });

/** Registra uma interação. Se houve descanso, começa uma sessão nova. */
export function tocar(e: EstadoPausa | null, agora: number): EstadoPausa {
  if (!e || agora < e.ultimo || agora - e.ultimo >= PAUSA.descansoMs) return novoEstado(agora);
  return { ...e, ultimo: agora };
}

/** Hora de sugerir pausa? Nunca em partida online (quem joga não pode sair). */
export function deveSugerir(e: EstadoPausa | null, agora: number, emPartidaOnline = false): boolean {
  if (!e || emPartidaOnline) return false;
  if (agora - e.ultimo >= PAUSA.descansoMs) return false;
  return agora >= e.proxima;
}

/** O aluno escolheu continuar: adia a próxima sugestão. */
export const adiar = (e: EstadoPausa, agora: number): EstadoPausa => ({ ...e, proxima: agora + PAUSA.adiarMs });

/** Minutos de uso contínuo (para a frase do aviso). */
export const minutosDeUso = (e: EstadoPausa, agora: number): number => Math.max(0, Math.round((agora - e.inicio) / 60_000));

export function parsePausa(raw: string | null): EstadoPausa | null {
  try {
    const o = JSON.parse(raw ?? 'null') as Partial<EstadoPausa> | null;
    if (o && [o.inicio, o.ultimo, o.proxima].every((n) => typeof n === 'number' && Number.isFinite(n))) return o as EstadoPausa;
  } catch { /* corrompido */ }
  return null;
}
