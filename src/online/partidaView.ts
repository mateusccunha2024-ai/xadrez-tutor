// Dados para a tela da partida online: material, peças capturadas, lista de lances e alerta de tempo. Lógica pura.
import { Chess } from 'chess.js';

export type TipoPeca = 'q' | 'r' | 'b' | 'n' | 'p';
export const ORDEM_PECAS: TipoPeca[] = ['q', 'r', 'b', 'n', 'p'];
export const VALOR_PECA: Record<TipoPeca, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
const INICIAL: Record<TipoPeca, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
/** Peças no tabuleiro como letras usadas por fontes/símbolos de xadrez (Unicode). */
export const SIMBOLO: Record<'b' | 'p', Record<TipoPeca, string>> = {
  b: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  p: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export interface Material {
  /** Peças que cada lado já capturou (do adversário), da mais valiosa à menos. */
  capturadas: { b: TipoPeca[]; p: TipoPeca[] };
  /** Pontos no tabuleiro: positivo = brancas na frente. */
  saldo: number;
}

/** Material e capturas a partir do FEN (promoções contam pelo que está no tabuleiro). */
export function materialDoFen(fen: string): Material {
  const cont = { b: { q: 0, r: 0, b: 0, n: 0, p: 0 }, p: { q: 0, r: 0, b: 0, n: 0, p: 0 } };
  for (const ch of (fen.split(' ')[0] ?? '')) {
    const t = ch.toLowerCase() as TipoPeca;
    if (!(t in INICIAL)) continue;
    cont[ch === ch.toLowerCase() ? 'p' : 'b'][t]++;
  }
  const faltando = (lado: 'b' | 'p'): TipoPeca[] => ORDEM_PECAS.flatMap((t) => Array<TipoPeca>(Math.max(0, INICIAL[t] - cont[lado][t])).fill(t));
  const pts = (lado: 'b' | 'p') => ORDEM_PECAS.reduce((n, t) => n + VALOR_PECA[t] * cont[lado][t], 0);
  return { capturadas: { b: faltando('p'), p: faltando('b') }, saldo: pts('b') - pts('p') };
}

/** Lances em notação algébrica (SAN) a partir do PGN do servidor. */
export function lancesSan(pgn: string): string[] {
  try { const c = new Chess(); c.loadPgn(pgn); return c.history(); } catch { return []; }
}
export interface ParLances { n: number; b: string; p?: string }
export function paresDeLances(san: string[]): ParLances[] {
  const o: ParLances[] = [];
  for (let i = 0; i < san.length; i += 2) o.push({ n: i / 2 + 1, b: san[i], p: san[i + 1] });
  return o;
}

export type NivelTempo = 'ok' | 'baixo' | 'critico';
/** Alerta visual: menos de 30 s = baixo; menos de 10 s = crítico (ou ≤ 10% do tempo inicial em ritmos longos). */
export function nivelTempo(ms: number, baseMs = 0): NivelTempo {
  if (ms < 10_000 || (baseMs >= 600_000 && ms < baseMs * 0.05)) return 'critico';
  if (ms < 30_000 || (baseMs >= 600_000 && ms < baseMs * 0.1)) return 'baixo';
  return 'ok';
}

/** "+12 de rating contra Fulano." / "−9 de rating contra Fulano." */
export function textoDelta(delta: number, adversario: string): string {
  if (delta === 0) return `Rating igual contra ${adversario}.`;
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)} de rating contra ${adversario}.`;
}
