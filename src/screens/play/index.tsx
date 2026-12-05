import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, CoachBubble, EmptyState, EvalBar, Skeleton, Toast } from '../../ui';
import type { PromoPiece } from '../../ui/board-logic';
import { getEngine, getMaia, getProgress } from '../../services';
import { LEVELS, EVAL_DEPTH, HINT_DEPTH } from '../../chess/levels';
import { evalBarPercent, formatEval, toWhitePerspective } from '../../chess/eval';
import { sanPt } from '../../coach';
import { setReviewInput } from '../review/state';
import { useLocation } from '../../app/router';
import './play.css';
import {
  MAIA_RATINGS, PlayGame, hintAdvance, hintView, nextSeed, opponentName, opponentRating, parseOpponent,
  type HintStep, type HintView, type Opponent, type Side,
} from './state';

const OPP_KEY = 'xt.opp';
const COLOR_KEY = 'xt.color';

type Phase = 'setup' | 'loading' | 'playing' | 'error';

interface Session { game: PlayGame; saved: Promise<string> | null }
/** Partida em andamento sobrevive à troca de aba (módulo vive enquanto o app está aberto). */
let session: Session | null = null;

interface EvalView { pct: number; label: string }
const EVEN: EvalView = { pct: 50, label: '0.0' };

export default function Play() {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const alive = useRef(true);
  const evalToken = useRef(0);

  const { query } = useLocation();
  const [opp, setOpp] = useState<Opponent>(() => {
    const n = Number(query.nivel);
    if (LEVELS.some((l) => l.id === n)) return { kind: 'stockfish', level: n };
    return parseOpponent(localStorage.getItem(OPP_KEY));
  });
  const [colorPref, setColorPref] = useState<Side | 'r'>(() => (localStorage.getItem(COLOR_KEY) as Side | 'r') || 'w');
  const [phase, setPhase] = useState<Phase>(session ? 'playing' : 'setup');
  const [errorMsg, setErrorMsg] = useState('');
  const [thinking, setThinking] = useState(false);
  const [ev, setEv] = useState<EvalView>(EVEN);
  const [hint, setHint] = useState<{ view: HintView; best: string; fen: string } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState(false);

  const game = session?.game ?? null;

  // ---------- motor ----------
  async function evaluate(g: PlayGame) {
    if (g.outcome().over || g.friend) return;
    const token = ++evalToken.current;
    const myGen = g.gen;
    const fen = g.fen;
    try {
      const engine = await getEngine();
      const r = await engine.analyze(fen, { depth: EVAL_DEPTH, skill: 20 });
      if (!alive.current || token !== evalToken.current || myGen !== g.gen || fen !== g.fen) return;
      const w = toWhitePerspective({ scoreCp: r.scoreCp, mate: r.mate }, fen.split(' ')[1] as Side);
      setEv({ pct: evalBarPercent(w.scoreCp, w.mate), label: formatEval(w.scoreCp, w.mate) });
    } catch { /* a barra só fica desatualizada */ }
  }

  async function botTurn(g: PlayGame) {
    if (!g.botTurn) return;
    const myGen = g.gen;
    const fen = g.fen;
    setThinking(true);
    let moved = false;
    try {
      let uci: string | null = null;
      if (g.opponent.kind === 'maia') {
        const bot = await getMaia(g.opponent.rating);
        uci = (await bot.pickMove(g.fenHistory())).uci;
      } else {
        const lv = LEVELS.find((l) => l.id === (g.opponent as { level: number }).level) ?? LEVELS[0];
        const engine = await getEngine();
        uci = (await engine.analyze(fen, { depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill })).bestMove;
      }
      if (!alive.current || myGen !== g.gen || fen !== g.fen) return;
      if (uci) moved = !!g.botMove(uci);
      if (!moved) setToast('O adversário não achou um lance. Tente desfazer ou começar de novo.');
    } catch {
      if (alive.current && myGen === g.gen) setToast('O adversário parou de responder. Tente desfazer ou começar de novo.');
    } finally {
      if (alive.current && myGen === g.gen) setThinking(false);
    }
    if (!alive.current || myGen !== g.gen) return;
    refresh();
    if (moved) afterMove(g);
  }

  function afterMove(g: PlayGame) {
    setHint(null);
    refresh();
    if (g.outcome().over) { void finish(g); return; }
    // O motor é um só: enquanto o bot pensa não avaliamos; a barra atualiza na vez do aluno.
    if (g.botTurn) void botTurn(g);
    else void evaluate(g);
  }

  // ---------- fim de jogo ----------
  function finish(g: PlayGame): Promise<string> {
    if (!session || session.game !== g) return Promise.resolve('');
    if (session.saved) return session.saved;
    const out = g.outcome();
    if (!out.over) return Promise.resolve('');
    const p = (async () => {
      if (g.friend) return `amigo-${g.startedAt}`; // entre amigos: sem rating e sem resumo de partida
      try {
        const progress = getProgress();
        const saved = await progress.saveGameSummary({
          result: out.result,
          opponentRating: opponentRating(g.opponent),
          color: g.player,
          moves: Math.ceil(g.plies / 2),
          rated: g.rated,
        });
        await progress.registerActivity(new Date(), g.minutes());
        return saved.id;
      } catch {
        return `local-${g.startedAt}`;
      }
    })();
    session.saved = p;
    return p;
  }

  async function analyze() {
    const g = game;
    if (!g || busy) return;
    setBusy(true);
    try {
      const id = await finish(g);
      setReviewInput({ id: id || `local-${g.startedAt}`, moves: g.uciMoves(), student: g.player, opponent: opponentName(g.opponent), result: g.outcome().over ? (g.outcome() as { result: 0 | 0.5 | 1 }).result : null, casual: g.opponent.kind === 'amigo' });
      location.hash = '#/review';
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  // ---------- início / ações ----------
  async function start(chosen: Opponent = opp) {
    const side: Side = colorPref === 'r' ? nextSeed() : colorPref;
    localStorage.setItem(OPP_KEY, JSON.stringify(chosen));
    localStorage.setItem(COLOR_KEY, colorPref);
    setOpp(chosen);
    setErrorMsg('');
    setPhase('loading');
    try {
      if (chosen.kind !== 'amigo') await getEngine(); // Stockfish também faz a barra e a dica
      if (chosen.kind === 'maia') await getMaia(chosen.rating);
    } catch (e) {
      if (!alive.current) return;
      setErrorMsg(chosen.kind === 'maia' ? 'Não consegui carregar o bot humano neste aparelho.' : 'Não consegui carregar o motor de xadrez.');
      setPhase('error');
      return;
    }
    if (!alive.current) return;
    const g = new PlayGame(side, chosen);
    session = { game: g, saved: null };
    evalToken.current++;
    setEv(EVEN);
    setHint(null);
    setThinking(false);
    setConfirmResign(false);
    setFlipped(false);
    setPhase('playing');
    afterMove(g);
  }

  function leaveGame() {
    if (session) session.game.gen++;
    session = null;
    evalToken.current++;
    setHint(null);
    setThinking(false);
    setConfirmResign(false);
    setPhase('setup');
  }

  function onPlayerMove(from: string, to: string, promo?: PromoPiece) {
    const g = game;
    if (!g || !g.playerMove(from, to, promo)) { refresh(); return; }
    evalToken.current++;
    afterMove(g);
  }

  function undo() {
    const g = game;
    if (!g || !g.undo()) return;
    setThinking(false);
    setEv(EVEN);
    afterMove(g);
  }

  function resign() {
    const g = game;
    if (!g) return;
    g.resign();
    setConfirmResign(false);
    setThinking(false);
    setHint(null);
    refresh();
    void finish(g);
  }

  async function askHint() {
    const g = game;
    if (!g || !g.isPlayerTurn || hintLoading) return;
    if (hint) { setHint(null); return; }
    const myGen = g.gen;
    const fen = g.fen;
    setHintLoading(true);
    try {
      const engine = await getEngine();
      const r = await engine.analyze(fen, { depth: HINT_DEPTH, skill: 20 });
      if (!alive.current || myGen !== g.gen || fen !== g.fen) return;
      if (!r.bestMove) { setToast('Sem dica para esta posição.'); return; }
      g.hints++;
      setHint({ view: hintView('pergunta', fen, r.bestMove), best: r.bestMove, fen });
    } catch {
      if (alive.current) setToast('Não consegui calcular a dica agora.');
    } finally {
      if (alive.current) setHintLoading(false);
    }
  }

  function pickHint(id: string) {
    if (!hint) return;
    const next: HintStep | null = hintAdvance(hint.view.step, id);
    if (!next) { setHint(null); return; }
    setHint({ ...hint, view: hintView(next, hint.fen, hint.best) });
  }

  // ---------- ciclo de vida ----------
  useEffect(() => {
    alive.current = true;
    const g = session?.game;
    if (g) {
      // voltou para a aba com partida aberta: retoma
      refresh();
      if (g.botTurn) void botTurn(g);
      else void evaluate(g);
    }
    return () => { alive.current = false; evalToken.current++; };
  }, []);

  const outcome = game?.outcome();
  const over = !!outcome?.over;
  const arrows = useMemo(() => (hint?.view.arrow ? [{ from: hint.view.arrow.from, to: hint.view.arrow.to, tone: 'green' as const }] : []), [hint?.view.arrow?.from, hint?.view.arrow?.to]);
  const highlights = useMemo(() => (hint?.view.highlight ? [{ square: hint.view.highlight, tone: 'yellow' as const }] : []), [hint?.view.highlight]);
  const dests = game && !thinking ? game.dests() : undefined;

  // ---------- telas ----------
  if (phase === 'loading') {
    return (
      <div class="stack" aria-busy="true">
        <h1 class="screen-title">Jogar</h1>
        <Skeleton label={opp.kind === 'maia' ? 'Carregando o bot humano' : 'Carregando o motor'} height="28px" radius="var(--r-pill)" />
        <Skeleton height="358px" radius="var(--r-sm)" />
        <CoachBubble thinking />
        <p class="muted">{opp.kind === 'maia' ? 'Carregando o bot humano (modelo de ~4 MB, só na primeira vez)…' : 'Carregando o motor de xadrez…'}</p>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div class="stack">
        <h1 class="screen-title">Jogar</h1>
        <EmptyState
          title="Ops, deu problema"
          text={errorMsg}
          mood="alerta"
          action={
            <div class="stack play-actions">
              {opp.kind === 'maia' && <Button full onClick={() => void start({ kind: 'stockfish', level: 3 })}>Jogar contra o Stockfish (Médio)</Button>}
              <Button full variant="secondary" onClick={() => void start(opp)}>Tentar de novo</Button>
              <Button full variant="ghost" onClick={() => setPhase('setup')}>Voltar</Button>
            </div>
          }
        />
      </div>
    );
  }

  if (phase === 'setup' || !game) {
    return (
      <div class="stack">
        <h1 class="screen-title">Jogar</h1>
        <CoachBubble mood="feliz" text="Escolha com quem você quer jogar. Se travar, é só pedir uma dica!" />
        <section class="stack" aria-labelledby="opp-h">
          <h2 id="opp-h" class="sec-title">Adversário</h2>
          <div class="seg" role="radiogroup" aria-label="Tipo de adversário">
            <button type="button" role="radio" aria-checked={opp.kind === 'stockfish'} class="seg__btn" onClick={() => setOpp({ kind: 'stockfish', level: opp.kind === 'stockfish' ? opp.level : 1 })}>Computador</button>
            <button type="button" role="radio" aria-checked={opp.kind === 'maia'} class="seg__btn" onClick={() => setOpp({ kind: 'maia', rating: opp.kind === 'maia' ? opp.rating : 1100 })}>Bot humano</button>
            <button type="button" role="radio" aria-checked={opp.kind === 'amigo'} class="seg__btn" onClick={() => setOpp({ kind: 'amigo' })}>Amigo</button>
          </div>
          {opp.kind === 'amigo' ? (
            <p class="muted">Dois jogadores no mesmo aparelho: brancas e pretas se revezam no tabuleiro. Sem dica e sem rating. Ao final, o professor analisa a partida.</p>
          ) : opp.kind === 'stockfish' ? (
            <div class="opts" role="radiogroup" aria-label="Nível do computador">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={opp.level === l.id} class="opt" onClick={() => setOpp({ kind: 'stockfish', level: l.id })}>
                  <span class="opt__main">{l.id}. {l.nome}</span>
                  <span class="opt__sub">~{opponentRating({ kind: 'stockfish', level: l.id })}</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div class="opts" role="radiogroup" aria-label="Rating do bot humano">
                {MAIA_RATINGS.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={opp.rating === r} class="opt" onClick={() => setOpp({ kind: 'maia', rating: r })}>
                    <span class="opt__main">Maia {r}</span>
                    <span class="opt__sub">{r === 1100 ? 'iniciante' : r === 1500 ? 'intermediário' : 'avançado'}</span>
                  </button>
                ))}
              </div>
              <p class="muted">O bot humano erra como gente de verdade. Carrega na primeira partida.</p>
            </>
          )}
        </section>
        {opp.kind !== 'amigo' && <section class="stack" aria-labelledby="color-h">
          <h2 id="color-h" class="sec-title">Sua cor</h2>
          <div class="seg" role="radiogroup" aria-label="Sua cor">
            {([['w', 'Brancas'], ['b', 'Pretas'], ['r', 'Sorteio']] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={colorPref === k} class="seg__btn" onClick={() => setColorPref(k)}>{label}</button>
            ))}
          </div>
        </section>}
        <Button size="lg" full onClick={() => void start()}>Começar a partida</Button>
        {session === null && toast && <Toast message={toast} tone="warn" onClose={() => setToast('')} />}
      </div>
    );
  }

  // ---------- partida ----------
  const lm = game.lastMove();
  const rated = game.rated;
  const friend = game.friend;
  const sideName = game.turn === 'w' ? 'brancas' : 'pretas';
  const coachText = over
    ? outcome!.text
    : thinking
      ? undefined
      : hint
        ? hint.view.text
        : friend
          ? `${game.chess.inCheck() ? 'Xeque! ' : ''}Vez das ${sideName}.`
          : game.isPlayerTurn
          ? game.chess.inCheck() ? 'Você está em xeque! Proteja o rei.' : game.plies === 0 ? 'Sua vez. Boa sorte!' : 'Sua vez.'
          : '';
  const mood = over ? ((outcome as { result: number }).result === 1 ? 'feliz' : 'neutro') : hint ? 'pensando' : 'neutro';

  return (
    <div class="stack play">
      <div class="row play__head">
        <h1 class="screen-title play__title">Jogar</h1>
        <span class="chip">{opponentName(game.opponent)}</span>
      </div>
      {!friend && <EvalBar whitePercent={ev.pct} label={ev.label} />}
      <Board
        fen={game.fen}
        orientation={(game.player === 'w') !== flipped ? 'white' : 'black'}
        lastMove={lm}
        check={game.chess.inCheck()}
        movable={!over && !thinking && game.isPlayerTurn ? (game.turn === 'w' ? 'white' : 'black') : undefined}
        dests={dests}
        arrows={arrows}
        highlights={highlights}
        onMove={onPlayerMove}
        label={friend ? `Tabuleiro. Vez das ${game.turn === 'w' ? 'brancas' : 'pretas'}.` : `Tabuleiro. Você joga de ${game.player === 'w' ? 'brancas' : 'pretas'}.`}
      />
      <CoachBubble
        text={coachText}
        mood={mood}
        thinking={thinking && !over}
        options={hint && !over ? hint.view.options : undefined}
        onPick={pickHint}
      />
      {!thinking && !over && !game.isPlayerTurn && <p class="muted">Aguardando o adversário…</p>}

      {over ? (
        <Card tone="accent" title="Fim da partida">
          <div class="stack">
            <p>{Math.ceil(game.plies / 2)} lances jogados{friend ? ' entre amigos. Esta partida não mexe no seu rating.' : ` contra ${opponentName(game.opponent)}.`}</p>
            {!rated && !friend && <p class="muted">Você usou dica, então a partida não mexe no seu rating.</p>}
            <Button size="lg" full onClick={() => void analyze()} disabled={busy}>Analisar com o professor</Button>
            <Button variant="secondary" full onClick={leaveGame}>Nova partida</Button>
          </div>
        </Card>
      ) : (
        <>
          <div class="play__controls">
            {friend
              ? <Button variant="secondary" onClick={() => setFlipped((f) => !f)}>Girar tabuleiro</Button>
              : <Button variant="secondary" onClick={() => void askHint()} disabled={!game.isPlayerTurn || thinking || hintLoading}>{hintLoading ? 'Pensando…' : hint ? 'Fechar dica' : 'Dica'}</Button>}
            <Button variant="secondary" onClick={undo} disabled={!game.canUndo || thinking}>Desfazer</Button>
            <Button variant="ghost" onClick={() => setConfirmResign(true)}>{friend ? `Desistir (${sideName})` : 'Desistir'}</Button>
          </div>
          {confirmResign && (
            <Card title={friend ? `As ${sideName} desistem?` : 'Desistir da partida?'}>
              <div class="row">
                <Button variant="secondary" onClick={resign}>Sim, desistir</Button>
                <Button variant="ghost" onClick={() => setConfirmResign(false)}>Continuar jogando</Button>
              </div>
            </Card>
          )}
        </>
      )}

      <details class="textmoves">
        <summary>Jogar por texto (sem usar o tabuleiro)</summary>
        <p class="muted" aria-live="polite">
          {game.plies === 0 ? 'Nenhum lance ainda.' : `Último lance: ${lastMoveText(game)}.`}
        </p>
        {game.isPlayerTurn && !over ? (
          <ul class="movelist" aria-label={friend ? `Lances legais das ${sideName}` : 'Seus lances legais'}>
            {game.legalMoves().map((m) => (
              <li key={m.uci}><button type="button" class="chipbtn" onClick={() => onPlayerMove(m.from, m.to, (m.promotion as PromoPiece | undefined))}>{m.text}</button></li>
            ))}
          </ul>
        ) : (
          <p class="muted">{over ? 'Partida encerrada.' : 'Aguarde a vez do adversário.'}</p>
        )}
      </details>
      {toast && <Toast message={toast} tone="warn" onClose={() => setToast('')} />}
    </div>
  );
}

function lastMoveText(g: PlayGame): string {
  const h = g.chess.history();
  const san = sanPt(h[h.length - 1]);
  const who = (h.length % 2 === 1 ? 'brancas' : 'pretas');
  return `${who} jogaram ${san}`;
}
