export interface UciInfo {
  depth: number;
  scoreCp: number | null;
  mate: number | null;
  pv: string[];
  /** Índice da linha (MultiPV), só quando a linha traz `multipv`. */
  multipv?: number;
}

export interface UciBestMove {
  bestMove: string | null;
  ponder?: string;
}

/** Interpreta uma linha "info ..." com score exato. Retorna null se não houver score utilizável. */
export function parseInfo(line: string): UciInfo | null {
  const t = line.trim().split(/\s+/);
  if (t[0] !== 'info') return null;
  let depth = 0;
  let scoreCp: number | null = null;
  let mate: number | null = null;
  let hasScore = false;
  const pv: string[] = [];
  let multipv: number | undefined;
  for (let i = 1; i < t.length; i++) {
    const w = t[i];
    if (w === 'depth') {
      depth = parseInt(t[++i], 10) || 0;
    } else if (w === 'multipv') {
      multipv = parseInt(t[++i], 10) || 1;
    } else if (w === 'score') {
      const kind = t[++i];
      const val = parseInt(t[++i], 10);
      if (Number.isNaN(val)) return null;
      if (kind === 'cp') scoreCp = val;
      else if (kind === 'mate') mate = val;
      else return null;
      hasScore = true;
      const next = t[i + 1];
      if (next === 'lowerbound' || next === 'upperbound') return null;
    } else if (w === 'pv') {
      pv.push(...t.slice(i + 1));
      break;
    }
  }
  if (!hasScore) return null;
  return multipv === undefined || multipv === 1 ? { depth, scoreCp, mate, pv } : { depth, scoreCp, mate, pv, multipv };
}

/** Interpreta "bestmove e2e4 [ponder e7e5]". "(none)" vira bestMove null. */
export function parseBestMove(line: string): UciBestMove | null {
  const t = line.trim().split(/\s+/);
  if (t[0] !== 'bestmove' || t.length < 2) return null;
  const bestMove = t[1] === '(none)' || t[1] === '0000' ? null : t[1];
  const res: UciBestMove = { bestMove };
  const pi = t.indexOf('ponder');
  if (pi >= 0 && t[pi + 1] && t[pi + 1] !== '(none)') res.ponder = t[pi + 1];
  return res;
}
