// Desafio na medida certa (fluxo) e feedback de quase-acerto nos puzzles. Lógica pura.

/** Resultado recente de um puzzle na sessão. */
export interface Tentativa { ok: boolean; ms: number }

export const PASSO_FLUXO = 150;
export const LIMITE_FLUXO = 300;
const RAPIDO_MS = 20_000;

export type MotivoFluxo = 'facil' | 'dificil' | null;

/**
 * 3 erros seguidos → puzzles mais fáceis (evita frustração).
 * 5 acertos seguidos, todos rápidos e sem dica → mais difíceis (evita tédio).
 * Devolve o novo deslocamento de rating da sessão e o motivo (para a mensagem).
 */
export function ajustarFluxo(hist: readonly Tentativa[], desloc: number): { desloc: number; motivo: MotivoFluxo } {
  const ult3 = hist.slice(-3);
  if (ult3.length === 3 && ult3.every((t) => !t.ok)) {
    return { desloc: Math.max(-LIMITE_FLUXO, desloc - PASSO_FLUXO), motivo: 'facil' };
  }
  const ult5 = hist.slice(-5);
  if (ult5.length === 5 && ult5.every((t) => t.ok && t.ms <= RAPIDO_MS)) {
    return { desloc: Math.min(LIMITE_FLUXO, desloc + PASSO_FLUXO), motivo: 'dificil' };
  }
  return { desloc, motivo: null };
}

export const MSG_FLUXO: Record<Exclude<MotivoFluxo, null>, string> = {
  facil: 'Vamos um pouco mais leve para firmar a ideia.',
  dificil: 'Você está voando! Os próximos são mais difíceis.',
};

/** Dica em 3 camadas: 1 = tema, 2 = peça, 3 = casa de destino. Cada camada reduz o crédito, nunca zera. */
export const CREDITO_DICA = [1, 0.75, 0.5, 0.25] as const;

export function creditoPuzzle(o: { errou: boolean; camadas: number; passosCertos: number }): number {
  if (o.errou) return o.passosCertos > 0 ? 0.25 : 0; // quase-acerto: acertou o começo, faltou a continuação
  return CREDITO_DICA[Math.max(0, Math.min(3, o.camadas))];
}

/** Mensagem do quase-acerto para puzzles de vários lances. */
export function msgQuaseAcerto(passosCertos: number, total: number): string | null {
  if (passosCertos <= 0 || total <= 1) return null;
  return `Quase! Você acertou ${passosCertos} de ${total} lances. Falta só a continuação: tente de novo daqui.`;
}
