import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button } from './Button';
import { Modal } from './Modal';
import { getSettings } from '../platform/settings';
import { playMoveSound, soundFor } from '../platform/sound';
import { PROMO_CHOICES, isPromotion, toAutoShapes, type ArrowShape, type PromoPiece, type SquareShape } from './board-logic';

export interface BoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  /** Último lance [de, para] para destacar. */
  lastMove?: [string, string];
  check?: boolean;
  arrows?: ArrowShape[];
  highlights?: SquareShape[];
  /** Quem pode mexer as peças (undefined = tabuleiro só de leitura). */
  movable?: 'white' | 'black' | 'both';
  /** Lances legais: casa → destinos. */
  dests?: Map<string, string[]>;
  /** Chamado ao soltar a peça; `promotion` vem da escolha no modal. */
  onMove?: (from: string, to: string, promotion?: PromoPiece) => void;
  label?: string;
  /** Jogada antecipada: com `movable` = sua cor, dá para preparar o lance na vez do adversário; ele sai assim que o adversário joga. */
  premove?: boolean;
}

/** Wrapper do chessground (Preact). Setas/destaques/orientação vêm de props. */
/** De quem é a vez, lido da FEN (o chessground não deduz sozinho). */
function turnOf(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}

export function Board({ fen, orientation = 'white', lastMove, check, arrows, highlights, movable, dests, onMove, label = 'Tabuleiro de xadrez', premove = false }: BoardProps) {
  const host = useRef<HTMLDivElement>(null);
  const cg = useRef<Api | null>(null);
  const fenRef = useRef(fen);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  fenRef.current = fen;
  const prevFen = useRef<string | null>(null);
  const prevLast = useRef<string | undefined>(undefined);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    cg.current = Chessground(host.current!, {
      fen,
      orientation,
      turnColor: turnOf(fen),
      coordinates: true,
      animation: { enabled: !reduced, duration: 180 },
      highlight: { lastMove: true, check: true },
      draggable: { enabled: true },
      premovable: { enabled: premove, showDests: true, castle: true },
      movable: {
        free: false,
        showDests: true,
        events: {
          after: (from: Key, to: Key) => {
            if (isPromotion(fenRef.current, from, to)) setPending({ from, to });
            else onMoveRef.current?.(from, to);
          },
        },
      },
    });
    return () => { cg.current?.destroy(); cg.current = null; };
  }, []);

  useEffect(() => {
    // som do lance: só quando o último lance muda junto com a posição
    const lm = lastMove ? lastMove.join('') : undefined;
    if (lm && lm !== prevLast.current) {
      const k = soundFor(prevFen.current, fen, !!check);
      if (k) { const st = getSettings().get(); playMoveSound(k, st.somLance, st.som); }
    }
    prevFen.current = fen;
    prevLast.current = lm;
    cg.current?.set({
      fen,
      orientation,
      turnColor: turnOf(fen),
      lastMove: lastMove as Key[] | undefined,
      check: check || false,
      movable: { color: movable, dests: (dests ?? new Map()) as Map<Key, Key[]> },
      drawable: { autoShapes: toAutoShapes(arrows, highlights) },
    });
    if (!movable) cg.current?.cancelPremove();
    // chegou a sua vez: executa a jogada preparada (se ainda for legal; senão o chessground descarta)
    else if (premove && movable === turnOf(fen) && dests && dests.size) cg.current?.playPremove();
  }, [fen, orientation, lastMove?.[0], lastMove?.[1], check, movable, dests, arrows, highlights, premove]);

  const cancel = () => { setPending(null); cg.current?.set({ fen: fenRef.current }); };
  const pick = (p: PromoPiece) => { const m = pending!; setPending(null); onMoveRef.current?.(m.from, m.to, p); };

  return (
    <div class="board" role="group" aria-label={label}>
      <div class="board__host" ref={host} />
      {pending && (
        <Modal title="Promover o peão para…" onClose={cancel} actions={<Button variant="ghost" onClick={cancel}>Cancelar</Button>}>
          <div class="promo">
            {PROMO_CHOICES.map((c) => (
              <Button key={c.piece} variant="secondary" onClick={() => pick(c.piece)} aria-label={c.name}>
                <span class="promo__glyph" aria-hidden="true">{c.glyph}</span>
                <span class="promo__name">{c.name}</span>
              </Button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
