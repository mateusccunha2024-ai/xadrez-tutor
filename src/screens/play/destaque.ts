// "Lance brilhante!": reconhece, sem chamar o motor de novo, quando o jogador acha um lance especial.
// Usa a análise que a barra de avaliação já fez na vez dele (melhor lance e placar).
// - brilhante: jogou o melhor lance do motor e ele entrega material (sacrifício), numa posição ainda não decidida.
// - mate: jogou o melhor lance numa posição com mate forçado em até 5 lances (mostrado uma vez por partida).
import { Chess, type Square } from 'chess.js';

export type Destaque = 'brilhante' | 'mate';

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** Acima disso (centipeões a favor de quem joga) a posição já está ganha: sacrifício não impressiona. */
export const JA_GANHO_CP = 400;
export const MATE_MAX = 5;

export interface AnaliseAntes {
  fen: string;
  best: string | null;
  /** Placar do ponto de vista de quem joga nesta posição. */
  scoreCp: number | null;
  mate: number | null;
}

/** Quanto material o lance entrega (em peões), olhando a captura mais barata do adversário e a retomada. 0 = não entrega. */
export function materialEntregue(fenAntes: string, uci: string): number {
  let c: Chess;
  try { c = new Chess(fenAntes); } catch { return 0; }
  let mv;
  try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return 0; }
  if (!mv) return 0;
  const to = mv.to as Square;
  const movida = VALOR[mv.promotion ?? mv.piece] ?? 0;
  const ganho = mv.captured ? VALOR[mv.captured] ?? 0 : 0;
  if (c.isGameOver()) return 0;
  // capturas do adversário na casa de chegada, da peça mais barata para a mais cara
  const caps = c.moves({ verbose: true }).filter((m) => m.to === to && m.captured).sort((a, b) => (VALOR[a.piece] ?? 0) - (VALOR[b.piece] ?? 0));
  if (!caps.length) return 0;
  const atac = caps[0];
  c.move({ from: atac.from, to: atac.to, promotion: atac.promotion });
  const retoma = c.moves({ verbose: true }).some((m) => m.to === to && m.captured);
  const perda = movida - ganho - (retoma ? VALOR[atac.piece] ?? 0 : 0);
  return Math.max(0, perda);
}

/** O lance merece destaque? `mateJaMostrado` evita repetir "mate" a cada lance da mesma sequência. */
export function destaqueDoLance(a: AnaliseAntes | null, fenAntes: string, uci: string, mateJaMostrado = false): Destaque | null {
  if (!a || a.fen !== fenAntes || !a.best || a.best.slice(0, 4) !== uci.slice(0, 4)) return null;
  if ((a.best[4] ?? '') !== (uci[4] ?? '')) return null;
  if (a.mate !== null && a.mate > 1 && a.mate <= MATE_MAX) return mateJaMostrado ? null : 'mate';
  if (a.mate !== null) return null; // mate em 1 já encerra a partida; levando mate, nada a festejar
  if ((a.scoreCp ?? 0) >= JA_GANHO_CP) return null;
  return materialEntregue(fenAntes, uci) >= 2 ? 'brilhante' : null;
}
