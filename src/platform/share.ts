// Compartilhar o desafio do dia (estilo Wordle, sem spoiler): texto puro, sem lances nem posição.
export const SHARE_LINK = 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest';

/** Resultado de cada lance do aluno: acertou direto, acertou com dica, ou errou. */
export type StepMark = 'ok' | 'hint' | 'fail';

const SQUARE: Record<StepMark, string> = { ok: '🟩', hint: '🟨', fail: '🟥' };

export interface ChallengeShare {
  marks: StepMark[];
  /** Dias seguidos de estudo (0 = não mostra). */
  streak: number;
  date: Date;
}

/** Texto de compartilhamento. Não inclui lances, FEN nem tema do puzzle. */
export function challengeShareText({ marks, streak, date }: ChallengeShare): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const failed = marks.includes('fail');
  const hinted = marks.includes('hint');
  const verdict = failed ? '♟ Não resolvi dessa vez' : hinted ? '♟ Resolvi com uma dica' : '♟ Resolvi de primeira!';
  const lines = [
    `Xadrez Tutor · Desafio de ${dd}/${mm}`,
    `${verdict} ${marks.map((m) => SQUARE[m]).join('')}`.trimEnd(),
  ];
  if (streak > 0) lines.push(`Sequência: ${streak} ${streak === 1 ? 'dia' : 'dias'} 🔥`);
  lines.push(`Treine também: ${SHARE_LINK}`);
  return lines.join('\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

interface ShareEnv {
  share?: (d: { text: string }) => Promise<void>;
  writeText?: (t: string) => Promise<void>;
}

/** Compartilha pelo sistema, ou copia. Nunca lança: cancelar não é erro. */
export async function shareText(text: string, env?: ShareEnv): Promise<ShareOutcome> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const share = env ? env.share : nav && typeof nav.share === 'function' ? (d: { text: string }) => nav.share(d) : undefined;
  const writeText = env ? env.writeText : nav?.clipboard?.writeText ? (t: string) => nav.clipboard.writeText(t) : undefined;
  if (share) {
    try { await share({ text }); return 'shared'; } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return 'cancelled';
      // falhou por outro motivo: tenta copiar
    }
  }
  if (writeText) {
    try { await writeText(text); return 'copied'; } catch { /* sem permissão */ }
  }
  return 'failed';
}
