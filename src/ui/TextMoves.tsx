import { Chess, type Square } from 'chess.js';
import { useMemo } from 'preact/hooks';
import { sanPt } from '../coach';
import type { PromoPiece } from './board-logic';

/**
 * Alternativa ao tabuleiro (teclado e leitor de tela): lista os lances legais do lado da vez como botões.
 * Usada em puzzles e lições; o Jogar tem a sua própria.
 */
export function TextMoves({ fen, enabled, onMove }: { fen: string; enabled: boolean; onMove: (from: string, to: string, promo?: PromoPiece) => void }) {
  const moves = useMemo(() => {
    try {
      return new Chess(fen).moves({ verbose: true }).map((m) => ({ from: m.from as Square, to: m.to as Square, promo: m.promotion as PromoPiece | undefined, text: sanPt(m.san) }));
    } catch {
      return [];
    }
  }, [fen]);
  return (
    <details class="textmoves">
      <summary>Jogar por texto (sem usar o tabuleiro)</summary>
      {enabled && moves.length ? (
        <ul class="movelist" aria-label="Lances legais">
          {moves.map((m) => (
            <li key={m.from + m.to + (m.promo ?? '')}><button type="button" class="chipbtn" onClick={() => onMove(m.from, m.to, m.promo)}>{m.text}</button></li>
          ))}
        </ul>
      ) : (
        <p class="muted">Aguarde a sua vez.</p>
      )}
    </details>
  );
}
