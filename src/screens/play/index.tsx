import { marcarAula } from '../../progress/aulaHoje';
import { primeiraVitoria } from '../../platform/metricas';
import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, CoachBubble, EmptyState, EvalBar, IconChesscom, Icone, ResultadoPalco, Skeleton, Toast, type TipoResultado } from '../../ui';
import type { PromoPiece } from '../../ui/board-logic';
import { efeitosPermitidos } from '../../ui/motion';
import { ESPERA_RESULTADO_MATE } from '../../ui/cinema';
import { getEngine, getMaia, getProgress } from '../../services';
import { LEVELS, EVAL_DEPTH, HINT_DEPTH } from '../../chess/levels';
import { evalBarPercent, formatEval, toWhitePerspective } from '../../chess/eval';
import { sanPt } from '../../coach';
import { setReviewInput } from '../review/state';
import { descreverCandidatos, escolherLance, personalidadePorId, todasPersonalidades } from '../../bots/personalities';
import { BOTS_LIGA, liberadoAte, numeroLiga, vencidosLiga } from '../../bots/liga';
import { loadSnapshot } from '../../platform';
import { atualizarEspelho, carregarEspelho, perfilSalvo } from '../../bots/espelho';
import { ID_ESPELHO, lanceDoLivro } from '../../bots/estilo';

carregarEspelho();
import {
  MAX_DIARIAS, STATUS_TEXTO, atualizarDiaria, diaKey, diariaParaJogo, loadDiarias, novaDiaria, removerDiaria, saveDiarias, statusDiaria,
  type Diaria,
} from './diarias';
import { useLocation } from '../../app/router';
import { registrarPartidaBot } from '../../progress/jornadaServico';
import { BotaoFalarLance, PensarAlto, useFalaDisponivel } from './VozPanel';
import '../../ui/hub.css';
import './play.css';
import {
  MAIA_RATINGS, PlayGame, hintAdvance, hintView, liveClassify, liveVerdict, liveWarning, nextSeed, opponentKey, opponentName, opponentRating, parseOpponent,
  type HintStep, type HintView, type Opponent, type Side,
} from './state';

const OPP_KEY = 'xt.opp';
const COLOR_KEY = 'xt.color';
const LIVE_KEY = 'xt.live';
/** Profundidade rápida do professor ao vivo. */
const LIVE_DEPTH = 8;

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
    if (query.opp === 'amigo') return { kind: 'amigo' };
    if (typeof query.bot === 'string' && personalidadePorId(query.bot)) return { kind: 'persona', id: query.bot };
    const n = Number(query.nivel);
    if (LEVELS.some((l) => l.id === n)) return { kind: 'stockfish', level: n };
    return parseOpponent(localStorage.getItem(OPP_KEY));
  });
  const [ligaLib, setLigaLib] = useState(1);
  useEffect(() => {
    let vivo = true;
    loadSnapshot(getProgress()).then((sn) => { if (vivo) setLigaLib(liberadoAte(vencidosLiga(sn.games.filter((g) => g.result === 1 && g.opponentKey).map((g) => g.opponentKey!)))); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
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
  const [liveOn, setLiveOn] = useState(() => localStorage.getItem(LIVE_KEY) === '1');
  const [teacher, setTeacher] = useState<{ text: string; options?: { id: string; label: string }[] } | null>(null);
  const [diarias, setDiarias] = useState<Diaria[]>(() => loadDiarias(localStorage));
  const falaOk = useFalaDisponivel();
  const [pensando, setPensando] = useState(false);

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

  /** Partida diária: guarda os lances (e o dia, quando o aluno acabou de jogar). */
  function persistDaily(g: PlayGame, studentMoved: boolean) {
    if (!g.daily) return;
    const next = atualizarDiaria(loadDiarias(localStorage), g, studentMoved ? diaKey() : null);
    saveDiarias(localStorage, next);
    setDiarias(next);
  }

  /** Professor ao vivo: analisa o lance que o aluno acabou de fazer, ANTES de o bot responder. */
  async function teach(g: PlayGame, before: string) {
    const myGen = g.gen;
    const after = g.fen;
    setThinking(true);
    let verdict: string | null = null;
    try {
      const engine = await getEngine();
      const a = await engine.analyze(before, { depth: LIVE_DEPTH, skill: 20 });
      const b = await engine.analyze(after, { depth: LIVE_DEPTH, skill: 20 });
      if (!alive.current || myGen !== g.gen || after !== g.fen) return;
      const { cls } = liveClassify(a, b, g.player);
      let bestSan: string | undefined;
      if (a.bestMove) {
        try { bestSan = new Chess(before).move({ from: a.bestMove.slice(0, 2), to: a.bestMove.slice(2, 4), promotion: a.bestMove[4] }).san; } catch { /* sem SAN */ }
      }
      verdict = liveVerdict(cls, bestSan);
    } catch { /* sem análise: segue o jogo normalmente */ }
    if (!alive.current || myGen !== g.gen) return;
    setThinking(false);
    if (verdict) {
      setHint(null);
      setTeacher({ text: verdict, options: [{ id: 'voltar', label: 'Voltar o lance' }, { id: 'manter', label: 'Manter o lance' }] });
      refresh();
      return;
    }
    afterMove(g);
  }

  function pickTeacher(id: string) {
    const g = game;
    if (!g) return;
    if (id === 'voltar' && g.takeBack()) {
      setTeacher(null);
      setEv(EVEN);
      persistDaily(g, false);
      afterMove(g, true);
      return;
    }
    setTeacher(null);
    afterMove(g);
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
      } else if (g.opponent.kind === 'persona') {
        const pers = personalidadePorId(g.opponent.id) ?? todasPersonalidades()[0];
        const perfil = pers.id === ID_ESPELHO ? perfilSalvo() : null;
        const livro = perfil ? lanceDoLivro(perfil, fen, g.plies, new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))) : null;
        if (livro) uci = livro;
        else {
        const engine = await getEngine();
        const r = await engine.analyze(fen, { depth: pers.depth, movetimeMs: pers.movetimeMs, skill: pers.skill, multiPv: pers.multiPv });
        const lines = r.lines ?? (r.bestMove ? [{ uci: r.bestMove, scoreCp: r.scoreCp, mate: r.mate }] : []);
        uci = escolherLance(descreverCandidatos(fen, lines), pers) ?? r.bestMove;
        }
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
    if (moved) { persistDaily(g, false); afterMove(g); }
  }

  function afterMove(g: PlayGame, skipWarning = false) {
    setHint(null);
    setTeacher(null);
    if (g.live && g.isPlayerTurn && !skipWarning && g.plies > 0) {
      const w = liveWarning(g.fen, g.player);
      if (w) setTeacher({ text: w });
    }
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
      if (g.daily) { const rest = removerDiaria(loadDiarias(localStorage), g.daily); saveDiarias(localStorage, rest); setDiarias(rest); }
      if (g.friend) return `amigo-${g.startedAt}`; // entre amigos: sem rating e sem resumo de partida
      try {
        const progress = getProgress();
        const saved = await progress.saveGameSummary({
          result: out.result,
          opponentRating: opponentRating(g.opponent),
          opponentKey: opponentKey(g.opponent),
          color: g.player,
          moves: Math.ceil(g.plies / 2),
          rated: g.rated,
          uci: g.uciMoves(),
          minutes: g.minutes(),
        });
        void progress.listGames().then(async (gs) => atualizarEspelho(gs, (await progress.getProfile()).ratingEstimado)).catch(() => {});
        await progress.registerActivity(new Date(), g.minutes());
        marcarAula('partida');
        if (out.result >= 1) primeiraVitoria(localStorage);
        if (g.plies >= 20) registrarPartidaBot(out.result === 1); // Rankings: partidas curtas demais não contam
        window.dispatchEvent(new Event('xt:game-saved'));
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
  async function start(chosen: Opponent = opp, daily: Diaria | null = null) {
    const side: Side = daily ? daily.player : colorPref === 'r' ? nextSeed() : colorPref;
    if (!daily) {
      localStorage.setItem(OPP_KEY, JSON.stringify(chosen));
      localStorage.setItem(COLOR_KEY, colorPref);
      localStorage.setItem(LIVE_KEY, liveOn ? '1' : '0');
    }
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
    const g = daily ? diariaParaJogo(daily) : new PlayGame(side, chosen);
    g.live = !daily && liveOn && chosen.kind !== 'amigo';
    session = { game: g, saved: null };
    evalToken.current++;
    setEv(EVEN);
    setHint(null);
    setTeacher(null);
    setThinking(false);
    setConfirmResign(false);
    setFlipped(false);
    setPhase('playing');
    afterMove(g);
  }

  async function startDaily(d: Diaria) {
    await start(d.opp, d);
  }

  function newDaily() {
    if (opp.kind === 'amigo' || diarias.length >= MAX_DIARIAS) return;
    const side: Side = colorPref === 'r' ? nextSeed() : colorPref;
    const d = novaDiaria(opp, side);
    const list = [...loadDiarias(localStorage), d];
    saveDiarias(localStorage, list);
    setDiarias(list);
    void startDaily(d);
  }

  function leaveGame() {
    if (session) session.game.gen++;
    session = null;
    setTeacher(null);
    evalToken.current++;
    setHint(null);
    setThinking(false);
    setConfirmResign(false);
    setPhase('setup');
  }

  function onPlayerMove(from: string, to: string, promo?: PromoPiece) {
    const g = game;
    if (!g || dailyLocked) { refresh(); return; }
    const before = g.fen;
    if (!g.playerMove(from, to, promo)) { refresh(); return; }
    evalToken.current++;
    persistDaily(g, true);
    if (g.live && !g.outcome().over) { setTeacher(null); setHint(null); refresh(); void teach(g, before); return; }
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

  const hoje = diaKey();
  const dailyRec = game?.daily ? diarias.find((d) => d.id === game.daily) : undefined;
  const dailyLocked = !!dailyRec && statusDiaria(dailyRec, hoje) === 'amanha';
  const outcome = game?.outcome();
  const over = !!outcome?.over;
  // faixa de resultado: só quando a partida termina com a tela aberta (não ao reabrir uma já encerrada; entre amigos não há "você")
  const fimVisto = useRef<{ g: PlayGame | null; over: boolean }>({ g: null, over: false });
  const [faixa, setFaixa] = useState<{ tipo: TipoResultado; motivo: string } | null>(null);
  useEffect(() => {
    const f = fimVisto.current;
    if (game !== f.g) { fimVisto.current = { g: game, over }; setFaixa(null); return; }
    if (over && !f.over && game && !game.friend && outcome?.over) {
      const faixa = { tipo: (outcome.result === 1 ? 'vitoria' : outcome.result === 0.5 ? 'empate' : 'derrota') as TipoResultado, motivo: MOTIVO_FIM[outcome.reason] };
      // no mate, a câmera do tabuleiro conta o lance final antes do resultado em tela cheia
      if (outcome.reason === 'mate' && efeitosPermitidos()) {
        const t = setTimeout(() => setFaixa(faixa), ESPERA_RESULTADO_MATE);
        f.over = over;
        return () => clearTimeout(t);
      }
      setFaixa(faixa);
    }
    f.over = over;
  }, [game, over]);
  const arrows = useMemo(() => (hint?.view.arrow ? [{ from: hint.view.arrow.from, to: hint.view.arrow.to, tone: 'green' as const }] : []), [hint?.view.arrow?.from, hint?.view.arrow?.to]);
  const highlights = useMemo(() => (hint?.view.highlight ? [{ square: hint.view.highlight, tone: 'yellow' as const }] : []), [hint?.view.highlight]);
  const dests = game && !thinking && !dailyLocked ? game.dests() : undefined;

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
        <section class="hub-hero" aria-labelledby="pl-online">
          <div class="hub-hero__top">
            <span class="hub-hero__ico" aria-hidden="true"><Icone de="globe" size={22} /></span>
            <div>
              <h2 id="pl-online" class="hub-hero__t">Jogar online</h2>
              <p class="hub-hero__s">Contra pessoas de verdade, com relógio.</p>
            </div>
          </div>
          <div class="hub-hero__row" role="group" aria-label="Ritmo rápido">
            {([['1+0', '1', 'min', '1 min'], ['3+2', '3+2', '', '3 mais 2'], ['10+0', '10', 'min', '10 min'], ['1d', '1', 'dia', '1 dia por lance']] as const).map(([r, n, u, a]) => (
              <a key={r} class="hub-chip" href={`#/online?ritmo=${encodeURIComponent(r)}`} aria-label={`Partida online de ${a}`}>{n}{u && <small>&nbsp;{u}</small>}</a>
            ))}
            <a class="hub-chip hub-chip--mais" href="#/online" aria-label="Todos os ritmos, de 1 minuto a 3 dias">Mais<small>&nbsp;ritmos</small></a>
          </div>
          <div class="hub-hero__actions">
            <a class="hub-hero__btn" href="#/online">Jogar online</a>
            <a class="hub-hero__btn hub-hero__btn--alt" href="#/online">Desafiar amigo</a>
          </div>
        </section>
        <section class="stack" aria-labelledby="opp-h">
          <h2 id="opp-h" class="hub-sec__h">Jogar contra o computador</h2>
          <div class="seg" role="radiogroup" aria-label="Tipo de adversário">
            <button type="button" role="radio" aria-checked={opp.kind === 'stockfish'} class="seg__btn" onClick={() => setOpp({ kind: 'stockfish', level: opp.kind === 'stockfish' ? opp.level : 1 })}>Computador</button>
            <button type="button" role="radio" aria-checked={opp.kind === 'maia'} class="seg__btn" onClick={() => setOpp({ kind: 'maia', rating: opp.kind === 'maia' ? opp.rating : 1100 })}>Bot humano</button>
            <button type="button" role="radio" aria-checked={opp.kind === 'persona'} class="seg__btn" onClick={() => setOpp({ kind: 'persona', id: opp.kind === 'persona' ? opp.id : todasPersonalidades()[0].id })}>Personagens</button>
            <button type="button" role="radio" aria-checked={opp.kind === 'amigo'} class="seg__btn" onClick={() => setOpp({ kind: 'amigo' })}>Amigo</button>
          </div>
          {opp.kind === 'amigo' ? (
            <p class="muted">Dois jogadores no mesmo aparelho: brancas e pretas se revezam no tabuleiro. Sem dica e sem rating. Ao final, o professor analisa a partida.</p>
          ) : opp.kind === 'persona' ? (
            <>
              <div class="persona-grid" role="radiogroup" aria-label="Personagem">
                {[...todasPersonalidades(), ...BOTS_LIGA].map((p) => {
                  const n = numeroLiga(p.id);
                  const preso = n !== null && n > ligaLib;
                  return (
                    <button key={p.id} type="button" role="radio" aria-checked={opp.id === p.id} class="persona" disabled={preso}
                      aria-label={preso ? `${p.nome}, bloqueado: vença o bot ${ligaLib} da liga` : undefined} onClick={() => setOpp({ kind: 'persona', id: p.id })}>
                      <span class="persona__avatar" aria-hidden="true">{preso ? <Icone de="lock" size={24} /> : <Icone de={p.avatar} size={28} />}</span>
                      <span class="persona__nome">{n !== null ? `${n}. ` : ''}{p.nome}</span>
                      <span class="persona__sub">{p.rating} · {p.estilo}</span>
                    </button>
                  );
                })}
              </div>
              <p class="muted">{personalidadePorId(opp.id)?.descricao}</p>
              {opp.id.startsWith('liga-') && <p class="muted"><Icone de="trophy" size={16} class="ico-inline" /> Liga de Bots: {personalidadePorId(opp.id)?.nome} ({personalidadePorId(opp.id)?.rating})</p>}
              <a class="btn btn--secondary btn--full" href="#/bots"><Icone de="trophy" size={16} class="ico-inline" /> Progresso da Liga de Bots</a>
            </>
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
          <h2 id="color-h" class="hub-sec__h">Sua cor</h2>
          <div class="seg" role="radiogroup" aria-label="Sua cor">
            {([['w', 'Brancas'], ['b', 'Pretas'], ['r', 'Sorteio']] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={colorPref === k} class="seg__btn" onClick={() => setColorPref(k)}>{label}</button>
            ))}
          </div>
        </section>}
        {opp.kind !== 'amigo' && (
          <section class="stack" aria-labelledby="live-h">
            <h2 id="live-h" class="hub-sec__h">Professor ao vivo</h2>
            <button type="button" role="switch" aria-checked={liveOn} class="opt" onClick={() => setLiveOn((v) => !v)}>
              <span class="opt__main">{liveOn ? 'Ligado' : 'Desligado'}</span>
              <span class="opt__sub">avisa de ameaças e lances ruins</span>
            </button>
            {liveOn && <p class="muted">O Clever Hans comenta durante a partida e deixa você voltar um lance ruim. Essa partida não vale rating.</p>}
          </section>
        )}
        <Button size="lg" full onClick={() => void start()}>Começar a partida</Button>
        <section class="stack" aria-labelledby="daily-h">
          <h2 id="daily-h" class="hub-sec__h">Partidas diárias</h2>
          <p class="muted">Um lance por dia contra o bot, no seu ritmo. Até {MAX_DIARIAS} partidas ao mesmo tempo.</p>
          {diarias.length > 0 && (
            <ul class="daily-list">
              {diarias.map((d) => {
                const st = statusDiaria(d, diaKey());
                return (
                  <li key={d.id} class="daily-item">
                    <span class="daily-item__main">{opponentName(d.opp)}</span>
                    <span class="chip">{STATUS_TEXTO[st]}</span>
                    <Button size="sm" variant="secondary" onClick={() => void startDaily(d)}>Abrir</Button>
                  </li>
                );
              })}
            </ul>
          )}
          <Button variant="secondary" full onClick={newDaily} disabled={opp.kind === 'amigo' || diarias.length >= MAX_DIARIAS}>Nova partida diária</Button>
        </section>
        <section class="hub-sec" aria-labelledby="more-h">
          <h2 id="more-h" class="hub-sec__h">Mais formas de jogar</h2>
          <ul class="hub-grid">
            <li><a class="tile" href="#/analise-livre"><span class="tile__ico" aria-hidden="true"><Icone de="search" size={22} /></span><span class="tile__t">Tabuleiro de análise</span><span class="tile__s">Estude posições livremente</span></a></li>
            <li><button type="button" class="tile" onClick={() => void start({ kind: 'amigo' })}><span class="tile__ico" aria-hidden="true"><Icone de="people" size={22} /></span><span class="tile__t">Amigo no mesmo aparelho</span><span class="tile__s">Dois jogadores, um celular</span></button></li>
            <li><a class="tile" href="#/chesscom"><span class="tile__ico" aria-hidden="true"><IconChesscom width={22} height={22} /></span><span class="tile__t">Importar do Chess.com</span><span class="tile__s">Analise suas partidas de lá</span></a></li>
          </ul>
        </section>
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
      : dailyLocked
        ? 'Lance enviado! O próximo lance é amanhã. Volte então.'
        : teacher
          ? teacher.text
          : hint
        ? hint.view.text
        : friend
          ? `${game.chess.inCheck() ? 'Xeque! ' : ''}Vez das ${sideName}.`
          : game.isPlayerTurn
          ? game.chess.inCheck() ? 'Você está em xeque! Proteja o rei.' : game.plies === 0 ? 'Sua vez. Boa sorte!' : 'Sua vez.'
          : '';
  const mood = over ? ((outcome as { result: number }).result === 1 ? 'feliz' : 'neutro') : hint ? 'pensando' : teacher ? 'alerta' : 'neutro';

  return (
    <div class="stack play">
      {faixa && <ResultadoPalco tipo={faixa.tipo} motivo={faixa.motivo} onFechar={() => setFaixa(null)} />}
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
        movable={over ? undefined : friend ? (!thinking && game.isPlayerTurn ? (game.turn === 'w' ? 'white' : 'black') : undefined) : (game.player === 'w' ? 'white' : 'black')}
        premove={!friend}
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
        options={!over ? (teacher ? teacher.options : hint?.view.options) : undefined}
        onPick={teacher ? pickTeacher : pickHint}
      />
      {!thinking && !over && !teacher && !game.isPlayerTurn && <p class="muted">Aguardando o adversário…</p>}

      {over ? (
        <Card tone="accent" title="Fim da partida">
          <div class="stack">
            <p>{Math.ceil(game.plies / 2)} lances jogados{friend ? ' entre amigos. Esta partida não mexe no seu rating.' : ` contra ${opponentName(game.opponent)}.`}</p>
            {!rated && !friend && <p class="muted">{game.live ? 'Você jogou com o professor ao vivo, então a partida não mexe no seu rating.' : 'Você usou dica, então a partida não mexe no seu rating.'}</p>}
            <Button size="lg" full onClick={() => void analyze()} disabled={busy}>Analisar com o professor</Button>
            <Button variant="secondary" full onClick={leaveGame}>Nova partida</Button>
          </div>
        </Card>
      ) : (
        <>
          <div class="play__controls">
            {friend
              ? <Button variant="secondary" onClick={() => setFlipped((f) => !f)}>Girar tabuleiro</Button>
              : game.daily
                ? <Button variant="secondary" onClick={leaveGame}>Guardar e sair</Button>
                : <Button variant="secondary" onClick={() => void askHint()} disabled={!game.isPlayerTurn || thinking || hintLoading}>{hintLoading ? 'Pensando…' : hint ? 'Fechar dica' : 'Dica'}</Button>}
            <Button variant="secondary" onClick={undo} disabled={!game.canUndo || thinking}>Desfazer</Button>
            {falaOk && !friend && !dailyLocked && <BotaoFalarLance fen={game.fen} desligado={!game.isPlayerTurn || thinking} onLance={onPlayerMove} onMsg={setToast} />}
            {!friend && !dailyLocked && <Button variant="secondary" onClick={() => setPensando((p) => !p)} disabled={!game.isPlayerTurn || thinking}>Pensar alto</Button>}
            <Button variant="ghost" onClick={() => setConfirmResign(true)}>{friend ? `Desistir (${sideName})` : 'Desistir'}</Button>
          </div>
          {pensando && game.isPlayerTurn && !thinking && <PensarAlto fen={game.fen} comFala={falaOk} onComentario={(t) => setTeacher({ text: t })} onFechar={() => setPensando(false)} />}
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

const MOTIVO_FIM: Record<'mate' | 'afogamento' | 'repeticao' | 'material' | 'regra' | 'desistencia', string> = {
  mate: 'Xeque-mate', afogamento: 'Afogamento', repeticao: 'Repetição', material: 'Material insuficiente', regra: 'Regra dos 50 lances', desistencia: 'Desistência',
};

function lastMoveText(g: PlayGame): string {
  const h = g.chess.history();
  const san = sanPt(h[h.length - 1]);
  const who = (h.length % 2 === 1 ? 'brancas' : 'pretas');
  return `${who} jogaram ${san}`;
}
