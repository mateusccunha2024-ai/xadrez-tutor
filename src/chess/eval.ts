export interface Score {
  scoreCp: number | null;
  mate: number | null;
}

/** Converte placar de quem joga (UCI) para o ponto de vista das brancas. */
export function toWhitePerspective(score: Score, sideToMove: 'w' | 'b'): Score {
  if (sideToMove === 'w') return { ...score };
  return {
    scoreCp: score.scoreCp === null ? null : -score.scoreCp,
    mate: score.mate === null ? null : -score.mate,
  };
}

/** 0..100 (50 = igual), do ponto de vista das brancas. Mate = 0 ou 100. */
export function evalBarPercent(scoreCp: number | null, mate: number | null): number {
  if (mate !== null) {
    if (mate > 0) return 100;
    if (mate < 0) return 0;
    return 50;
  }
  if (scoreCp === null) return 50;
  const p = 100 / (1 + Math.exp(-scoreCp / 400));
  return Math.min(100, Math.max(0, p));
}

/** "+1.3", "-0.5", "M3", "-M2". */
export function formatEval(scoreCp: number | null, mate: number | null): string {
  if (mate !== null) return mate < 0 ? `-M${Math.abs(mate)}` : `M${mate}`;
  if (scoreCp === null) return '0.0';
  const v = scoreCp / 100;
  const s = v.toFixed(1);
  if (v > 0 && s !== '0.0') return `+${s}`;
  if (s === '-0.0') return '0.0';
  return s;
}
