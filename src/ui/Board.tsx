import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import type { ComponentChildren } from 'preact';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button } from './Button';
import { Modal } from './Modal';
import { getSettings } from '../platform/settings';
import { animacoesAtivas, efeitosPermitidos } from './motion';
import { CinemaFx, CinemaMoldura } from './CinemaFx';
import { lanceUnico, lerCena, type Cena } from './cinema';
import { ligarParalaxe } from './paralaxe';
import { garfosDeCavalo, reiEmXeque } from './reacoes';
import { intensidade } from './mapaCalor';
import './boardfx.css';
import { playMoveSound, soundFor } from '../platform/sound';
import { PROMO_CHOICES, endMarks, origemNaCasa, isPromotion, squarePos, toAutoShapes, type ArrowShape, type PromoPiece, type SquareShape } from './board-logic';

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
  /** Mapa de calor: casa → quantidade (ex.: erros). Desenhado por cima, sem atrapalhar o toque. */
  heat?: Record<string, number>;
  /** Overlays extras por cima do tabuleiro (irmãos do chessground; ex.: efeitos de combo). Devem ter pointer-events: none. */
  sobre?: ComponentChildren;
}

/** Wrapper do chessground (Preact). Setas/destaques/orientação vêm de props. */
/** De quem é a vez, lido da FEN (o chessground não deduz sozinho). */
function turnOf(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}

export function Board({ fen, orientation = 'white', lastMove, check, arrows, highlights, movable, dests, onMove, label = 'Tabuleiro de xadrez', premove = false, heat, sobre }: BoardProps) {
  const raiz = useRef<HTMLDivElement>(null);
  const [fx3d, setFx3d] = useState(() => getSettings().get().paralaxe);
  const host = useRef<HTMLDivElement>(null);
  const cg = useRef<Api | null>(null);
  const fenRef = useRef(fen);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  fenRef.current = fen;
  const prevFen = useRef<string | null>(null);
  const prevLast = useRef<string | undefined>(undefined);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  const [fx, setFx] = useState<{ sq: string; kind: 'pousou' | 'captura' | 'xeque'; n: number } | null>(null);
  const fxN = useRef(0);
  const [cena, setCena] = useState<{ c: Cena; n: number } | null>(null);

  useEffect(() => {
    cg.current = Chessground(host.current!, {
      fen,
      orientation,
      turnColor: turnOf(fen),
      coordinates: true,
      animation: { enabled: animacoesAtivas(getSettings().get().animacoes), duration: animacoesAtivas(getSettings().get().animacoes) ? 230 : 0 },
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
    const un = getSettings().subscribe(() => {
      const on = animacoesAtivas(getSettings().get().animacoes);
      cg.current?.set({ animation: { enabled: on, duration: on ? 230 : 0 } });
    });
    const un2 = getSettings().subscribe(() => setFx3d(getSettings().get().paralaxe));
    return () => { un(); un2(); cg.current?.destroy(); cg.current = null; };
  }, []);

  // parallax: só com a opção ligada, animações ligadas e sem pedido de movimento reduzido
  useEffect(() => {
    if (!fx3d || !raiz.current || !animacoesAtivas(getSettings().get().animacoes)) return;
    return ligarParalaxe(raiz.current);
  }, [fx3d]);

  // peças que reagem: rei em xeque treme, cavalo em garfo empina
  useEffect(() => {
    const aplicar = () => {
      const el = host.current;
      if (!el) return;
      el.querySelectorAll('piece.xt-treme, piece.xt-empina').forEach((p) => p.classList.remove('xt-treme', 'xt-empina'));
      const rei = reiEmXeque(fen, !!check);
      const garfos = new Set(garfosDeCavalo(fen));
      if (!rei && !garfos.size) return;
      el.querySelectorAll('piece').forEach((p) => {
        const k = (p as unknown as { cgKey?: string }).cgKey;
        if (!k) return;
        // origem contada do canto do tabuleiro: o chessground move a peça com transform (ver origemNaCasa)
        if (k === rei) { (p as HTMLElement).style.transformOrigin = origemNaCasa(k, orientation, 50, 80); p.classList.add('xt-treme'); }
        else if (garfos.has(k)) { (p as HTMLElement).style.transformOrigin = origemNaCasa(k, orientation, 30, 90); p.classList.add('xt-empina'); }
      });
    };
    const t1 = setTimeout(aplicar, 30);
    const t2 = setTimeout(aplicar, 320); // depois da animação do lance
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [fen, check, orientation]);

  useEffect(() => {
    // posição mudou: o rei tombado do mate anterior volta de pé (o chessground reaproveita a peça)
    if (fen !== prevFen.current) host.current?.querySelectorAll('piece.cine-tomba, piece.cine-coroa').forEach((p) => { p.classList.remove('cine-tomba', 'cine-coroa'); (p as HTMLElement).style.transformOrigin = ''; });
    // som do lance: só quando o último lance muda junto com a posição
    const lm = lastMove ? lastMove.join('') : undefined;
    if (lm && lm !== prevLast.current) {
      const k = soundFor(prevFen.current, fen, !!check);
      if (k) { const st = getSettings().get(); playMoveSound(k, st.somLance, st.som); }
      // animação de pousar a peça (e de captura/xeque) na casa de destino
      const to = lastMove![1];
      setFx({ sq: to, kind: k === 'capture' ? 'captura' : k === 'check' ? 'xeque' : 'pousou', n: ++fxN.current });
      // cinema: luz, partículas e câmera conforme o peso do lance (só com animações liberadas
      // e só quando a posição veio da anterior por esse lance; navegar pela análise não dispara)
      if (prevFen.current && efeitosPermitidos() && lanceUnico(prevFen.current, fen, lastMove![0], lastMove![1])) setCena({ c: lerCena(prevFen.current, fen, lastMove![0], lastMove![1]), n: fxN.current });
      else setCena(null);
      if (prevFen.current) {
        const el = [...(host.current?.querySelectorAll('piece') ?? [])].find((p) => (p as unknown as { cgKey?: string }).cgKey === to) as HTMLElement | undefined;
        if (el) { el.style.transformOrigin = origemNaCasa(to, orientation); el.classList.remove('xt-pousou'); void el.offsetWidth; el.classList.add('xt-pousou'); }
      }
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
    <div class={`board${fx3d ? ' board--3d' : ''}`} ref={raiz} role="group" aria-label={label}>
      <div class="board__cam">
        <div class="board__host" ref={host} />
        {fx && (() => { const p = squarePos(fx.sq, orientation); return <span key={fx.n} class={`bfx bfx--${fx.kind}`} style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-hidden="true" onAnimationEnd={() => setFx(null)} />; })()}
        {heat && (() => { const mx = Math.max(0, ...Object.values(heat)); return Object.entries(heat).map(([sq, n]) => { const p = squarePos(sq, orientation); const a = intensidade(n, mx); return a > 0 ? <span key={sq} class="bheat" style={{ left: `${p.left}%`, top: `${p.top}%`, opacity: 0.25 + a * 0.6 }} aria-hidden="true" /> : null; }); })()}
        {endMarks(fen).map((m) => { const p = squarePos(m.sq, orientation); return <span key={m.sq + m.kind} class={`bend bend--${m.kind}`} style={{ left: `${p.left + 8.5}%`, top: `${p.top - 1}%` }} aria-hidden="true">{m.kind === 'vence' ? '♛' : m.kind === 'perde' ? '#' : '½'}</span>; })}
        {cena && <CinemaFx key={cena.n} cena={cena.c} orientation={orientation} palco={raiz.current} onFim={() => setCena(null)} onMedidas={() => cg.current?.state.dom.bounds.clear()} />}
        {sobre}
      </div>
      {cena && <CinemaMoldura key={cena.n} cena={cena.c} />}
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
