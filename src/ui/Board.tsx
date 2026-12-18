import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import { h, type ComponentChildren } from 'preact';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Button } from './Button';
import { Modal } from './Modal';
import { getSettings } from '../platform/settings';
import { animacoesAtivas, efeitosPermitidos } from './motion';
import { CinemaFx, CinemaMoldura, Rastro } from './CinemaFx';
import { lanceUnico, lerCena, type Cena } from './cinema';
import { ligarParalaxe } from './paralaxe';
import { garfosDeCavalo, reiEmXeque } from './reacoes';
import { intensidade } from './mapaCalor';
import './boardfx.css';
import { playMoveSound, soundFor } from '../platform/sound';
import { MAX_FILA, promove, casasDaFila, destinosPreLance, escreverPosicao, posicaoComFila, precisaEspera, proximoPreLance, roquesComFila, roquesDaFen, plyDaFen, type PreLance } from './premoveQueue';
import { PROMO_CHOICES, alvosDeCaptura, endMarks, origemNaCasa, pecaCapturada, pecasPenduradas, isPromotion, squarePos, toAutoShapes, type ArrowShape, type PromoPiece, type SquareShape } from './board-logic';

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
  /** `pre` = lance saído da fila de pré-lances. */
  onMove?: (from: string, to: string, promotion?: PromoPiece, pre?: boolean) => void;
  label?: string;
  /**
   * Jogada antecipada (pré-lance): com `movable` = sua cor, dá para preparar VÁRIOS lances na vez do
   * adversário, inclusive com a mesma peça. Saem em ordem, um por vez, quando chega a sua vez; se o
   * próximo não for legal, a fila inteira é descartada. Cancela com clique direito, tocando fora do
   * tabuleiro ou tocando numa casa vazia sem peça selecionada.
   */
  premove?: boolean;
  /** Mapa de calor: casa → quantidade (ex.: erros). Desenhado por cima, sem atrapalhar o toque. */
  heat?: Record<string, number>;
  /** Overlays extras por cima do tabuleiro (irmãos do chessground; ex.: efeitos de combo). Devem ter pointer-events: none. */
  sobre?: ComponentChildren;
  /** Modo aprendizado: suas peças penduradas (atacadas e sem defesa) brilham fraco em vermelho. */
  avisos?: boolean;
}

/** Wrapper do chessground (Preact). Setas/destaques/orientação vêm de props. */
/** De quem é a vez, lido da FEN (o chessground não deduz sozinho). */
function turnOf(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}

export function Board({ fen, orientation = 'white', lastMove, check, arrows, highlights, movable, dests, onMove, label = 'Tabuleiro de xadrez', premove = false, heat, sobre, avisos = false }: BoardProps) {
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
  const [pending, setPending] = useState<{ from: string; to: string; pre?: boolean } | null>(null);
  const [fx, setFx] = useState<{ sq: string; kind: 'pousou' | 'captura' | 'xeque'; n: number } | null>(null);
  const fxN = useRef(0);
  // fila de pré-lances (ref = fonte da verdade; `filaVer` só força redesenho)
  const fila = useRef<PreLance[]>([]);
  const [filaVer, setFilaVer] = useState(0);
  const execFen = useRef<string | null>(null);
  const plyAnt = useRef<number>(-1);
  const saiuDoExec = useRef(false);
  const [qtdFila, setQtdFila] = useState(0);
  const modoPre = useRef(false);
  const movableRef = useRef(movable);
  movableRef.current = movable;
  const [cena, setCena] = useState<{ c: Cena; n: number } | null>(null);
  // a peça capturada não some de repente: uma cópia dela salta, gira e se desfaz na casa
  const [fantasma, setFantasma] = useState<{ casa: string; cor: 'white' | 'black'; papel: string; n: number } | null>(null);
  // ameaça visível: peça tocada → linhas até o que ela pode capturar
  const [mira, setMira] = useState<{ de: string; alvos: string[] } | null>(null);

  useEffect(() => {
    const ini = getSettings().get();
    cg.current = Chessground(host.current!, {
      fen,
      orientation,
      turnColor: turnOf(fen),
      coordinates: ini.coordenadas,
      animation: { enabled: animacoesAtivas(getSettings().get().animacoes), duration: animacoesAtivas(getSettings().get().animacoes) ? 230 : 0 },
      highlight: { lastMove: ini.ultimoLance, check: true },
      draggable: { enabled: true },
      // o pré-lance do próprio chessground só guarda UM lance; a fila é nossa (ver premoveQueue.ts)
      premovable: { enabled: false },
      events: {
        select: (k: Key) => {
          // o chessground não avisa quando desmarca: confere depois do clique
          setTimeout(() => {
            const sel = cg.current?.state.selected;
            const meu = movableRef.current && sel === k && cg.current?.state.pieces.get(k)?.color === (movableRef.current === 'both' ? cg.current?.state.turnColor : movableRef.current);
            setMira(meu ? { de: k, alvos: alvosDeCaptura(fenRef.current, k) } : null);
          }, 0);
        },
      },
      movable: {
        free: false,
        showDests: ini.lancesPossiveis,
        events: {
          after: (from: Key, to: Key) => {
            if (modoPre.current) {
              // vez do adversário: entra na fila (fila cheia = o lance volta no redesenho)
              if (fila.current.length < MAX_FILA) {
                const atual = posicaoComFila(fenRef.current, fila.current);
                const espera = precisaEspera(atual, { from, to });
                if (!getSettings().get().damaSempre && promove(atual, { from, to })) { setPending({ from, to, pre: true }); return; }
                fila.current = [...fila.current, espera ? { from, to, espera } : { from, to }];
              }
              // o chessground passa a vez ao adversário depois do lance; no modo pré-lance ela volta já,
              // senão o toque seguinte numa peça minha não seleciona até o redesenho
              if (movableRef.current === 'white' || movableRef.current === 'black') cg.current?.set({ turnColor: movableRef.current });
              setFilaVer((v) => v + 1);
              return;
            }
            if (isPromotion(fenRef.current, from, to)) setPending({ from, to });
            else onMoveRef.current?.(from, to);
          },
        },
      },
    });
    let coords = ini.coordenadas;
    const un = getSettings().subscribe(() => {
      const st = getSettings().get();
      const on = animacoesAtivas(st.animacoes);
      cg.current?.set({ animation: { enabled: on, duration: on ? 230 : 0 }, coordinates: st.coordenadas, highlight: { lastMove: st.ultimoLance }, movable: { showDests: st.lancesPossiveis } });
      // o chessground só desenha as coordenadas ao montar o tabuleiro de novo
      if (st.coordenadas !== coords) { coords = st.coordenadas; cg.current?.redrawAll(); }
    });
    const un2 = getSettings().subscribe(() => setFx3d(getSettings().get().paralaxe));
    return () => { un(); un2(); cg.current?.destroy(); cg.current = null; };
  }, []);

  // cancelar a fila: clique direito no tabuleiro, toque fora dele, ou toque em casa vazia sem peça selecionada
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const limpar = () => { if (fila.current.length) { fila.current = []; setFilaVer((v) => v + 1); } };
    const menu = (e: Event) => { if (fila.current.length) { e.preventDefault(); limpar(); } };
    const fora = (e: Event) => { if (fila.current.length && !el.contains(e.target as Node)) limpar(); };
    const dentro = (e: PointerEvent) => {
      if (!fila.current.length || !modoPre.current || e.button !== 0 || !cg.current || !host.current!.contains(e.target as Node)) return;
      if (cg.current.state.selected) return;
      const k = cg.current.getKeyAtDomPos([e.clientX, e.clientY]);
      if (!k) return;
      const meu = movableRef.current === 'white' ? 'w' : 'b';
      const p = posicaoComFila(fenRef.current, fila.current).get(k);
      if (!p || p.c !== meu) limpar();
    };
    el.addEventListener('contextmenu', menu);
    el.addEventListener('pointerdown', dentro, true);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('pointerdown', dentro, true);
      document.removeEventListener('pointerdown', fora, true);
    };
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
    if (fen !== prevFen.current) setMira(null);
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
      if (prevFen.current && efeitosPermitidos() && lanceUnico(prevFen.current, fen, lastMove![0], lastMove![1])) {
        const pc = pecaCapturada(prevFen.current, lastMove![0], lastMove![1]);
        setFantasma(pc ? { ...pc, n: fxN.current } : null);
        // tremor leve do tabuleiro no xeque (classe posta à mão: o chessground cuida das classes do host)
        const hostEl = host.current;
        if (k === 'check' && hostEl) { hostEl.classList.remove('bfx-treme'); void hostEl.offsetWidth; hostEl.classList.add('bfx-treme'); setTimeout(() => hostEl.classList.remove('bfx-treme'), 400); }
        // monta a cena no quadro seguinte: o lance (chessground + som) não espera o efeito (menos tarefas longas)
        const c = lerCena(prevFen.current, fen, lastMove![0], lastMove![1]);
        const n = fxN.current;
        requestAnimationFrame(() => { if (fxN.current === n) setCena({ c, n }); });
      }
      else setCena(null);
      if (prevFen.current) {
        const el = [...(host.current?.querySelectorAll('piece') ?? [])].find((p) => (p as unknown as { cgKey?: string }).cgKey === to) as HTMLElement | undefined;
        if (el) { el.style.transformOrigin = origemNaCasa(to, orientation); el.classList.remove('xt-pousou'); void el.offsetWidth; el.classList.add('xt-pousou'); }
      }
    }
    prevFen.current = fen;
    prevLast.current = lm;
    const vez = turnOf(fen);
    const unica = movable === 'white' || movable === 'black';
    const comPre = !!premove && unica && getSettings().get().premove;
    // sem pré-lance possível (fim, modo amigo, sem cor): fila some
    if (!comPre) { fila.current = []; execFen.current = null; }
    // posição voltou (desfazer, voltar o lance, nova partida): plano velho não vale mais
    const ply = plyDaFen(fen);
    if (ply < plyAnt.current) { fila.current = []; execFen.current = null; }
    plyAnt.current = ply;
    // já jogamos o pré-lance nesta posição, ela mudou e depois VOLTOU (ex.: servidor recusou): descarta o resto.
    // (re-render com a mesma posição antes do pai aplicar o lance não conta.)
    if (execFen.current !== null && fen !== execFen.current) saiuDoExec.current = true;
    if (comPre && movable === vez && execFen.current === fen && saiuDoExec.current && fila.current.length) fila.current = [];

    // chegou a sua vez com fila: sai o primeiro (uma vez por posição); ilegal = fila descartada
    if (comPre && movable === vez && fila.current.length && dests && execFen.current !== fen) {
      execFen.current = fen;
      saiuDoExec.current = false;
      const { lance, resto } = proximoPreLance(fila.current, dests);
      fila.current = resto;
      if (lance) {
        const promo = isPromotion(fen, lance.from, lance.to) ? lance.promo ?? 'q' : undefined;
        onMoveRef.current?.(lance.from, lance.to, promo, true);
      }
    }

    const pre = comPre && movable !== vez;
    modoPre.current = pre;
    const meu = movable === 'white' ? 'w' : 'b';
    const pos = pre ? posicaoComFila(fen, fila.current) : null;
    cg.current?.set({
      fen: pos ? escreverPosicao(pos) : fen,
      orientation,
      // no modo pré-lance o chessground acha que é a sua vez: assim dá para mexer à vontade
      turnColor: pre ? movable : vez,
      lastMove: lastMove as Key[] | undefined,
      check: check ? vez : false,
      movable: {
        color: movable,
        dests: (pos ? destinosPreLance(pos, meu, roquesComFila(roquesDaFen(fen), fila.current)) : dests ?? new Map()) as Map<Key, Key[]>,
      },
      highlight: { custom: (pre ? casasDaFila(fila.current) : new Map()) as Map<Key, string> },
      drawable: { autoShapes: toAutoShapes(arrows, highlights) },
    });
    if (fila.current.length !== qtdFila) setQtdFila(fila.current.length);
  }, [fen, orientation, lastMove?.[0], lastMove?.[1], check, movable, dests, arrows, highlights, premove, filaVer]);

  // calculado só quando a posição muda (chess.js), e só com avisos ligados e sua cor definida
  const corAvisos = avisos && movable && movable !== 'both' ? movable : null;
  // fim de partida: chess.js só quando a posição muda (antes rodava a cada render, inclusive nas cenas)
  const fimMarcas = useMemo(() => endMarks(fen), [fen]);
  const penduradas = useMemo(() => (corAvisos ? pecasPenduradas(fen, corAvisos) : []), [fen, corAvisos]);

  const cancel = () => { setPending(null); cg.current?.set({ fen: fenRef.current }); setFilaVer((v) => v + 1); };
  const pick = (p: PromoPiece) => {
    const m = pending!;
    setPending(null);
    if (m.pre) { const espera = precisaEspera(posicaoComFila(fenRef.current, fila.current), m); fila.current = [...fila.current, { from: m.from, to: m.to, promo: p, ...(espera ? { espera } : {}) }]; setFilaVer((v) => v + 1); }
    else onMoveRef.current?.(m.from, m.to, p);
  };

  return (
    <div class={`board${fx3d ? ' board--3d' : ''}`} ref={raiz} role="group" aria-label={label}>
      <div class="board__cam">
        <div class="board__host" ref={host} />
        {fantasma && (() => { const p = squarePos(fantasma.casa, orientation); return (
          <div class="cg-wrap bfx-fantasmas" aria-hidden="true">
            {h('piece', { key: `ft${fantasma.n}`, class: `${fantasma.cor} ${fantasma.papel} bfx-fantasma`, style: { left: `${p.left}%`, top: `${p.top}%` }, onAnimationEnd: () => setFantasma(null) })}
          </div>
        ); })()}
        {fx && (() => { const p = squarePos(fx.sq, orientation); return <span key={`fx${fx.n}`} class={`bfx bfx--${fx.kind}`} style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-hidden="true" onAnimationEnd={() => setFx(null)} />; })()}
        {heat && (() => { const mx = Math.max(0, ...Object.values(heat)); return Object.entries(heat).map(([sq, n]) => { const p = squarePos(sq, orientation); const a = intensidade(n, mx); return a > 0 ? <span key={sq} class="bheat" style={{ left: `${p.left}%`, top: `${p.top}%`, opacity: 0.25 + a * 0.6 }} aria-hidden="true" /> : null; }); })()}
        {fimMarcas.map((m) => { const p = squarePos(m.sq, orientation); return <span key={m.sq + m.kind} class={`bend bend--${m.kind}`} style={{ left: `${p.left + 8.5}%`, top: `${p.top - 1}%` }} aria-hidden="true">{m.kind === 'vence' ? '♛' : m.kind === 'perde' ? '#' : '½'}</span>; })}
        {mira && mira.alvos.length > 0 && (
          <div class="cine-mira-box" aria-hidden="true">
            {mira.alvos.map((a) => <Rastro key={a} de={mira.de} para={a} o={orientation} tom="mira" />)}
            {mira.alvos.map((a) => { const p = squarePos(a, orientation); return <i key={`a${a}`} class="cine-alvo" style={{ left: `${p.left}%`, top: `${p.top}%` }} />; })}
          </div>
        )}
        {penduradas.map((sq) => { const p = squarePos(sq, orientation); return <i key={`p${sq}`} class="cine-pendurada" style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-hidden="true" />; })}
        {cena && <CinemaFx key={`cena${cena.n}`} cena={cena.c} orientation={orientation} palco={raiz.current} onFim={() => setCena(null)} onMedidas={() => cg.current?.state.dom.bounds.clear()} />}
        {sobre}
      </div>
      {cena && <CinemaMoldura key={cena.n} cena={cena.c} />}
      <span class="sr-only" role="status" aria-live="polite">{qtdFila ? `${qtdFila} ${qtdFila === 1 ? 'pré-lance preparado' : 'pré-lances preparados'}. Clique direito ou toque fora do tabuleiro para cancelar.` : ''}</span>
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
