import { marcarAula } from '../../progress/aulaHoje';
import { primeiraVitoria } from '../../platform/metricas';
import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, CoachBubble, EmptyState, EvalBar, IconChesscom, Icone, LanceDestaque, ResultadoPalco, Skeleton, Toast, tocarFx, type TipoResultado } from '../../ui';
import { destaqueDoLance, type AnaliseAntes, type Destaque } from './destaque';
import type { PromoPiece } from '../../ui/board-logic';
import { efeitosPermitidos } from '../../ui/motion';
import { ESPERA_RESULTADO_MATE } from '../../ui/cinema';
import { getEngine, getMaia, getProgress } from '../../services';
import { LEVELS, EVAL_DEPTH, HINT_DEPTH } from '../../chess/levels';
import { evalBarPercent, formatEval, toWhitePerspective } from '../../chess/eval';
import { sanPt } from '../../coach';
import { setReviewInput } from '../review/state';
import { personalidadePorId, todasPersonalidades } from '../../bots/personalities';
import { lanceComForca, lanceDoBot, perfilDaPersonalidade, perfilDoNivel } from '../../bots/forca';
import { BOTS_LIGA, idLiga, ligaLiberada, proximoDaLiga } from '../../bots/liga';
import MenuBots from './MenuBots';
import { atualizarEspelho, carregarEspelho, perfilSalvo } from '../../bots/espelho';
import { ID_ESPELHO, lanceDoLivro } from '../../bots/estilo';

carregarEspelho();
import {
  MAX_DIARIAS, STATUS_TEXTO, atualizarDiaria, diaKey, diariaParaJogo, loadDiarias, novaDiaria, removerDiaria, saveDiarias, statusDiaria,
  type Diaria,
} from './diarias';
import { useLocation } from '../../app/router';
import { registrarPartidaBot } from '../../progress/jornadaServico';
import RecompensaBot from './RecompensaBot';
import { BotaoFalarLance, PensarAlto, useFalaDisponivel } from './VozPanel';
import { PerguntasHans } from './PerguntasHans';
import { coachArrows } from '../review/state';
import type { Seta, TipoFala } from '../../coach/types';
import '../../ui/hub.css';
import './play.css';
import {
  PlayGame, hintAdvance, hintView, liveClassify, liveVerdict, liveWarning, nextSeed, opponentKey, opponentName, opponentRating, parseOpponent,
  type HintStep, type HintView, type Opponent, type Side,
} from './state';
import { useGuardaVoltar, useVoltar } from '../../platform/voltar';
import { ControlesPartida, DeslizeLances, useRevisao } from '../../ui/ControlesPartida';
import { lerGiroAuto, pecasGiradas, salvarGiroAuto } from '../../ui/navLances';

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
  /** Análise da posição na vez do jogador (melhor lance), feita pela barra; serve para o "Lance brilhante". */
  const analiseVez = useRef<AnaliseAntes | null>(null);
  const mateMostrado = useRef<{ g: unknown; sim: boolean }>({ g: null, sim: false });
  const [destaque, setDestaque] = useState<{ k: number; tipo: Destaque; casa: string } | null>(null);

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
    // Relê a cada partida salva: a tela Jogar continua montada depois de vencer, e o próximo bot tem de abrir na hora.
    let vivo = true;
    const ler = () => { getProgress().listGames().then((gs) => { if (vivo) setLigaLib(ligaLiberada(gs)); }).catch(() => {}); };
    ler();
    window.addEventListener('xt:game-saved', ler);
    return () => { vivo = false; window.removeEventListener('xt:game-saved', ler); };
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
  const [teacher, setTeacher] = useState<{ text: string; options?: { id: string; label: string }[]; setas?: Seta[]; tipo?: TipoFala } | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [diarias, setDiarias] = useState<Diaria[]>(() => loadDiarias(localStorage));
  const falaOk = useFalaDisponivel();
  const [pensando, setPensando] = useState(false);

  const game = session?.game ?? null;
  const ucis = game ? game.uciMoves() : [];
  const rev = useRevisao(ucis);
  const [giroAuto, setGiroAuto] = useState(() => lerGiroAuto(localStorage));
  const [giroManual, setGiroManual] = useState(false);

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
      if (g.isPlayerTurn) analiseVez.current = { fen, best: r.bestMove ?? null, scoreCp: r.scoreCp ?? null, mate: r.mate ?? null };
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
      const { cls } = liveClassify(a, b, g.player, after);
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
        // Maia não carrega em alguns celulares (memória/WebView antigo): joga com a mesma força pelo Stockfish
        try { uci = (await (await getMaia(g.opponent.rating)).pickMove(g.fenHistory())).uci; }
        catch { uci = await lanceComForca(await getEngine(), fen, g.opponent.rating); }
      } else if (g.opponent.kind === 'persona') {
        const pers = personalidadePorId(g.opponent.id) ?? todasPersonalidades()[0];
        const perfil = pers.id === ID_ESPELHO ? perfilSalvo() : null;
        const livro = perfil ? lanceDoLivro(perfil, fen, g.plies, new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))) : null;
        if (livro) uci = livro;
        else {
        uci = await lanceDoBot(await getEngine(), fen, perfilDaPersonalidade(pers));
        }
      } else {
        uci = await lanceDoBot(await getEngine(), fen, perfilDoNivel(g.opponent.kind === 'stockfish' ? g.opponent.level : 0, opponentRating(g.opponent)));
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
        if (g.plies >= 20) registrarPartidaBot(out.result === 1, opponentRating(g.opponent)); // Rankings e recompensa: partidas curtas demais não contam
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
    setGiroManual(false);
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
    marcarDestaque(g, before, from + to + (promo ?? ''), to);
    persistDaily(g, true);
    if (g.live && !g.outcome().over) { setTeacher(null); setHint(null); refresh(); void teach(g, before); return; }
    afterMove(g);
  }

  /** Celebra o lance se ele for o melhor do motor e entregar material (ou seguir um mate curto). Só contra bots. */
  function marcarDestaque(g: PlayGame, before: string, uci: string, casa: string) {
    const a = analiseVez.current;
    analiseVez.current = null;
    if (!a || g.friend) return;
    if (mateMostrado.current.g !== g) mateMostrado.current = { g, sim: false };
    const tipo = destaqueDoLance(a, before, uci, mateMostrado.current.sim);
    if (!tipo) return;
    if (tipo === 'mate') mateMostrado.current.sim = true;
    setDestaque({ k: Date.now(), tipo, casa });
    tocarFx(tipo);
  }

  useEffect(() => {
    if (!destaque) return;
    const t = setTimeout(() => setDestaque(null), 1800);
    return () => clearTimeout(t);
  }, [destaque]);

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
  useVoltar(confirmResign && (() => setConfirmResign(false)));
  useGuardaVoltar(phase === 'playing' && game && !over && !game.daily ? { titulo: 'Sair da partida?', texto: 'O jogo fica parado até você voltar para Jogar.' } : null);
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
  const arrows = useMemo(() => (hint?.view.arrow ? [{ from: hint.view.arrow.from, to: hint.view.arrow.to, tone: 'green' as const }] : coachArrows(teacher?.setas)), [hint?.view.arrow?.from, hint?.view.arrow?.to, teacher?.setas]);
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
          {opp.kind === 'amigo'
            ? <p class="muted">Dois jogadores no mesmo aparelho: brancas e pretas se revezam no tabuleiro. Sem dica e sem rating. Ao final, o professor analisa a partida. <button type="button" class="btn btn--secondary btn--full" onClick={() => setOpp({ kind: 'persona', id: idLiga(Math.min(ligaLib, 100)) })}>Jogar contra um bot</button></p>
            : <MenuBots opp={opp} ligaLib={ligaLib} onEscolher={setOpp} />}
        </section>
        <div class="play__setup" role="group" aria-label="Configurações da partida">
          {opp.kind !== 'amigo' && <>
            <section class="stack play__setup-card" aria-labelledby="color-h">
              <h2 id="color-h" class="hub-sec__h">Sua cor</h2>
              <div class="seg" role="radiogroup" aria-label="Sua cor">
                {([['w', 'Brancas'], ['b', 'Pretas'], ['r', 'Sorteio']] as const).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={colorPref === k} class="seg__btn" onClick={() => setColorPref(k)}>{label}</button>
                ))}
              </div>
            </section>
            <section class="stack play__setup-card" aria-labelledby="live-h">
              <h2 id="live-h" class="hub-sec__h">Professor ao vivo</h2>
              <button type="button" role="switch" aria-checked={liveOn} class="opt" onClick={() => setLiveOn((v) => !v)}>
                <span class="opt__main">{liveOn ? 'Ligado' : 'Desligado'}</span>
                <span class="opt__sub">avisa de ameaças e lances ruins</span>
              </button>
              {liveOn && <p class="muted">O Clever Hans comenta durante a partida e deixa você voltar um lance ruim. Essa partida não vale rating.</p>}
            </section>
          </>}
          <div class="play__setup-cta">
            <Button size="lg" full onClick={() => void start()}>Começar a partida</Button>
          </div>
        </div>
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
  // venceu um bot da Liga: o seguinte já está liberado (atalho direto para ele)
  const proxLiga = over && !friend && (outcome as { result: number }).result === 1 ? proximoDaLiga(opponentKey(game.opponent)) : null;
  const mood = over ? ((outcome as { result: number }).result === 1 ? 'feliz' : 'neutro') : hint ? 'pensando' : teacher ? 'alerta' : 'neutro';
  const orientacao = (game.player === 'w') !== flipped ? 'white' as const : 'black' as const;
  const quemMexe = over || rev.vista ? undefined : friend ? (!thinking && game.isPlayerTurn ? (game.turn === 'w' ? 'white' as const : 'black' as const) : undefined) : (game.player === 'w' ? 'white' as const : 'black' as const);
  const girado = friend && pecasGiradas({ auto: giroAuto && !over, manual: giroManual, vez: game.turn, orientacao });

  return (
    <div class="stack play play--mesa">
      {faixa && <ResultadoPalco tipo={faixa.tipo} motivo={faixa.motivo} onFechar={() => setFaixa(null)} />}
      <div class="play__tab">
        <LinhaJogador orientacao={orientacao} topo amigo={friend} adversario={opponentName(game.opponent)} jogador={game.player} vez={over ? null : game.turn} />
        <DeslizeLances rev={rev} fen={rev.vista?.fen ?? game.fen} orientacao={orientacao} movable={quemMexe} girado={girado}>
          <Board
            fen={rev.vista?.fen ?? game.fen}
            orientation={orientacao}
            lastMove={rev.vista ? rev.vista.lastMove : lm}
            check={rev.vista ? rev.vista.check : game.chess.inCheck()}
            movable={quemMexe}
            premove={!friend && !rev.vista}
            dests={rev.vista ? undefined : dests}
            arrows={rev.vista ? undefined : arrows}
            highlights={rev.vista ? undefined : highlights}
            onMove={onPlayerMove}
            avisos={!over && !rev.vista}
            sobre={destaque && !rev.vista ? <LanceDestaque key={destaque.k} tipo={destaque.tipo} casa={destaque.casa} orientacao={orientacao} /> : undefined}
            label={friend ? `Tabuleiro. Vez das ${game.turn === 'w' ? 'brancas' : 'pretas'}.` : `Tabuleiro. Você joga de ${game.player === 'w' ? 'brancas' : 'pretas'}.`}
          />
        </DeslizeLances>
        <LinhaJogador orientacao={orientacao} amigo={friend} adversario={opponentName(game.opponent)} jogador={game.player} vez={over ? null : game.turn} />
        {!friend && <EvalBar whitePercent={ev.pct} label={ev.label} />}
      </div>
      <div class="play__lado">
      <div class="row play__head">
        <h1 class="screen-title play__title">Jogar</h1>
        <span class="chip">{opponentName(game.opponent)}</span>
      </div>
      <ControlesPartida rev={rev} ucis={ucis} onInverter={() => setFlipped((f) => !f)} onGirarPecas={friend ? () => setGiroManual((v) => !v) : undefined} />
      <HistoricoLances san={game.chess.history().map(sanPt)} ply={rev.ply} />
      {over && <div class="cp-revisao"><Button size="lg" full onClick={() => void analyze()} disabled={busy || game.plies === 0}><Icone de="brain" size={20} /> Revisão da partida</Button></div>}
      {friend && !over && (
        <button type="button" role="switch" aria-checked={giroAuto} class="opt" onClick={() => { salvarGiroAuto(localStorage, !giroAuto); setGiroAuto(!giroAuto); setGiroManual(false); }}>
          <span class="opt__main">Girar peças a cada lance: {giroAuto ? 'ligado' : 'desligado'}</span>
          <span class="opt__sub">quem está do outro lado da mesa lê as peças direito</span>
        </button>
      )}
      <div class={girado ? 'cp-texto-girado' : undefined}>
      <CoachBubble
        text={coachText}
        mood={mood}
        tipo={!over && !hint ? teacher?.tipo : undefined}
        thinking={(thinking || perguntando) && !over}
        options={!over ? (teacher ? teacher.options : hint?.view.options) : undefined}
        onPick={teacher ? pickTeacher : pickHint}
      />
      </div>
      {!thinking && !over && !teacher && !game.isPlayerTurn && <p class="muted">Aguardando o adversário…</p>}

      {over ? (
        <Card tone="accent" title="Fim da partida">
          <div class="stack">
            <p>{Math.ceil(game.plies / 2)} lances jogados{friend ? ' entre amigos. Esta partida não mexe no seu rating.' : ` contra ${opponentName(game.opponent)}.`}</p>
            {!rated && !friend && <p class="muted">{game.live ? 'Você jogou com o professor ao vivo, então a partida não mexe no seu rating.' : 'Você usou dica, então a partida não mexe no seu rating.'}</p>}
            <RecompensaBot />
            {proxLiga && <p class="play__desbloqueio"><Icone de="trophy" size={16} /> Desbloqueou {BOTS_LIGA[proxLiga - 1].nome}, o bot #{proxLiga} da Liga!</p>}
            {proxLiga && <Button size="lg" full onClick={() => void start({ kind: 'persona', id: idLiga(proxLiga) })}>Desafiar {BOTS_LIGA[proxLiga - 1].nome}</Button>}
            <Button variant="secondary" full onClick={leaveGame}>Nova partida</Button>
          </div>
        </Card>
      ) : (
        <>
          <div class="play__controls">
            {friend
              ? null
              : game.daily
                ? <Button variant="secondary" onClick={leaveGame}>Guardar e sair</Button>
                : <Button variant="secondary" onClick={() => void askHint()} disabled={!game.isPlayerTurn || thinking || hintLoading}>{hintLoading ? 'Pensando…' : hint ? 'Fechar dica' : 'Dica'}</Button>}
            <Button variant="secondary" onClick={undo} disabled={!game.canUndo || thinking}>Desfazer</Button>
            {falaOk && !friend && !dailyLocked && <BotaoFalarLance fen={game.fen} desligado={!game.isPlayerTurn || thinking} onLance={onPlayerMove} onMsg={setToast} />}
            {!friend && !dailyLocked && <Button variant="secondary" onClick={() => setPensando((p) => !p)} disabled={!game.isPlayerTurn || thinking}>Pensar alto</Button>}
            <Button variant="ghost" onClick={() => setConfirmResign(true)}>{friend ? `Desistir (${sideName})` : 'Desistir'}</Button>
          </div>
          {!friend && !dailyLocked && (
            <PerguntasHans
              fen={game.fen}
              aluno={game.player}
              ultimoAdv={ultimoAdv(game)}
              desligado={!game.isPlayerTurn || thinking}
              jaUsouAjuda={game.hints > 0 || game.live}
              onAjuda={() => { game.hints++; }}
              onPensando={setPerguntando}
              onResposta={(m) => { setHint(null); setTeacher({ text: m.fala, setas: m.setas, tipo: m.tipo }); }}
            />
          )}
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
    </div>
  );
}

/** Computador: quem joga de cada lado do tabuleiro e de quem é a vez. */
function LinhaJogador({ orientacao, topo, amigo, adversario, jogador, vez }: { orientacao: 'white' | 'black'; topo?: boolean; amigo: boolean; adversario: string; jogador: 'w' | 'b'; vez: 'w' | 'b' | null }) {
  const lado = (orientacao === 'white') !== !!topo ? 'w' as const : 'b' as const;
  const cor = lado === 'w' ? 'Brancas' : 'Pretas';
  const nome = amigo ? cor : lado === jogador ? 'Você' : adversario;
  return (
    <div class={`mesa-jog${vez === lado ? ' mesa-jog--vez' : ''}`}>
      <b>{nome}</b>{!amigo && <span>{cor}</span>}{vez === lado && <em>na vez</em>}
    </div>
  );
}

/** Computador: lances da partida em pares, com o lance que está na tela marcado. */
function HistoricoLances({ san, ply }: { san: string[]; ply: number }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [san.length]);
  if (san.length === 0) return null;
  const pares = Array.from({ length: Math.ceil(san.length / 2) }, (_, i) => i);
  return (
    <ol class="mesa-lances" ref={ref} aria-label="Histórico de lances">
      {pares.map((i) => (
        <li key={i}>
          <span>{i + 1}.</span>
          {[0, 1].map((k) => <span key={k} class={ply === i * 2 + k + 1 ? 'mesa-lances__atual' : undefined}>{san[i * 2 + k] ?? ''}</span>)}
        </li>
      ))}
    </ol>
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

/** Último lance do adversário (posição antes dele e o lance), se for a vez do aluno. */
function ultimoAdv(g: { isPlayerTurn: boolean; chess: Chess }): { antes: string; uci: string } | null {
  if (!g.isPlayerTurn) return null;
  const h = g.chess.history({ verbose: true });
  const m = h[h.length - 1];
  return m ? { antes: m.before, uci: m.from + m.to + (m.promotion ?? '') } : null;
}
