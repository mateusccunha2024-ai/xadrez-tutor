import { lerTela } from '../../platform/tela';
import { compartilharCartao, fraseDoCartao } from '../../platform/cartao';
import { primeiraVitoria } from '../../platform/metricas';
import { registrarErro } from '../../ui/mapaCalor';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, TextMoves, Button, CoachBubble, Skeleton, EmptyState, Toast, ComboMedidor, OndaCasa, Perfeito, passoCombo, tocarFx, ResolvidoFx } from '../../ui';
import { challengeShareText, shareText, type StepMark } from '../../platform/share';
import type { Expression } from '../../ui';
import { checkMove, pickPuzzle, themeName, type Puzzle } from '../../content/puzzles';
import { frase, sanPt } from '../../coach';
import { getProgress, getPuzzles } from '../../services';
import { gravarEvento } from '../../progress/tilt';
import { registrarAcao } from '../../progress/jornadaServico';
import { curarErro, puzzlesDeErros, PREFIXO_ERRO } from '../../progress/erroPuzzles';
import { ajustarFluxo, creditoPuzzle, MSG_FLUXO, msgQuaseAcerto, type Tentativa } from '../../progress/fluxo';
import { gravarDominio } from '../../progress/dominio';
import { marcarAula } from '../../progress/aulaHoje';
import {
  applyPuzzleResult, applyUciFen, kv, legalDests, loadPuzzleState, mainTheme, minutesSince, savePuzzleState,
  sanLine, themeChoices, toUci, type PuzzleState,
} from './logic';

type Phase = 'intro' | 'play' | 'wait' | 'done';
interface Msg { text: string; mood: Expression }

interface Props { initialTheme?: string; puzzleId?: string; challenge?: boolean; /** L17: usa só os erros do aluno como puzzles. */ meusErros?: boolean }

export default function PuzzlesTab({ initialTheme, puzzleId, challenge, meusErros }: Props = {}) {
  const [pool, setPool] = useState<Puzzle[] | null>(null);
  const [error, setError] = useState('');
  const [state, setState] = useState<PuzzleState | null>(null);
  const [weak, setWeak] = useState<string[]>([]);
  const [theme, setTheme] = useState<string | undefined>(initialTheme || undefined);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [fen, setFen] = useState('');
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [last, setLast] = useState<[string, string] | undefined>();
  const [msg, setMsg] = useState<Msg>({ text: '', mood: 'neutro' });
  const [hint, setHint] = useState(0);
  const [arrow, setArrow] = useState<[string, string] | null>(null);
  const [tick, setTick] = useState(0);
  const [delta, setDelta] = useState<number | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const [toast, setToast] = useState('');
  const run = useRef({ failed: false, hinted: false, settled: false, start: 0, theme: '', marks: [] as StepMark[], stepFailed: false, stepHinted: false, camadas: 0 });
  // Fluxo: deslocamento de dificuldade da sessão (3 erros → mais fácil; 5 acertos rápidos → mais difícil).
  const fluxo = useRef({ hist: [] as Tentativa[], desloc: 0 });
  const timers = useRef<number[]>([]);
  // Combo: acertos seguidos na sessão (zera no erro). Efeitos com timers próprios (não somem ao trocar de puzzle).
  const comboN = useRef(0);
  const [combo, setCombo] = useState<{ n: number; quase: boolean; onda: { sq: string; k: number } | null; perfeito: number }>({ n: 0, quase: false, onda: null, perfeito: 0 });
  const fxTimers = useRef<number[]>([]);
  const fxLater = (fn: () => void, ms: number) => { fxTimers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => fxTimers.current.forEach(clearTimeout), []);
  function contarCombo(acertou: boolean, casa?: string) {
    const p = passoCombo(comboN.current, acertou);
    comboN.current = p.n;
    const k = Date.now();
    setCombo((c) => ({ n: p.n, quase: p.quase, onda: acertou && casa ? { sq: casa, k } : c.onda, perfeito: p.perfeito ? k : c.perfeito }));
    if (p.quase) fxLater(() => setCombo((c) => (c.quase ? { ...c, quase: false } : c)), 1600);
    if (acertou) fxLater(() => setCombo((c) => (c.onda?.k === k ? { ...c, onda: null } : c)), 1000);
    if (p.perfeito) { tocarFx('combo'); fxLater(() => setCombo((c) => (c.perfeito === k ? { ...c, perfeito: 0 } : c)), 1200); }
  }
  const seed = useRef(0);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const progress = getProgress();
        const [p, prof, w] = await Promise.all([meusErros ? progress.allTraining().then((it) => puzzlesDeErros(it, 1000)) : getPuzzles(), progress.getProfile(), progress.weakestThemes(3)]);
        if (!alive) return;
        const s = loadPuzzleState(kv(), prof.ratingEstimado);
        setPool(p); setState(s); setWeak(w);
        const wanted = puzzleId ? p.find((x) => x.id === puzzleId) : undefined;
        next(p, s, initialTheme || undefined, wanted);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Erro ao carregar os puzzles');
      }
    })();
    return () => { alive = false; };
  }, []);

  function next(p: Puzzle[], s: PuzzleState, th: string | undefined, forced?: Puzzle) {
    timers.current.forEach(clearTimeout); timers.current = [];
    const pz = forced ?? pickPuzzle({ rating: s.rating + fluxo.current.desloc, theme: th, excludeIds: s.done }, p);
    if (!pz) { setPuzzle(null); setExhausted(true); return; }
    setExhausted(false);
    seed.current += 1;
    run.current = { failed: false, hinted: false, settled: !!forced && s.done.includes(forced.id), start: Date.now(), theme: mainTheme(pz, th), marks: [], stepFailed: false, stepHinted: false, camadas: 0 };
    setPuzzle(pz); setStep(0); setHint(0); setArrow(null); setDelta(null); setLast(undefined);
    setFen(pz.preFen); setPhase('intro');
    setMsg({ text: 'Veja o lance do adversário…', mood: 'pensando' });
    later(() => {
      setFen(pz.fen); setLast(pz.opponentMove ? [pz.opponentMove.slice(0, 2), pz.opponentMove.slice(2, 4)] : undefined);
      setPhase('play');
      const lado = pz.color === 'white' ? 'brancas' : 'pretas';
      const repeat = !!forced && s.done.includes(forced.id);
      const pre = forced && challenge ? (repeat ? 'Desafio do dia (já feito, agora é só treino). ' : 'Desafio do dia! ') : '';
      setMsg({ text: `${pre}Sua vez, jogando de ${lado}. Ache o melhor lance!`, mood: 'neutro' });
      setTick((t) => t + 1);
    }, 600);
  }

  /** Fecha o puzzle: rating, estatística, ids, contador e meta diária (uma única vez). */
  function settle(pz: Puzzle, score: number) {
    if (run.current.settled || !state) return;
    run.current.settled = true;
    const ns = applyPuzzleResult(state, pz, score);
    gravarEvento(kv(), { t: Date.now(), k: score === 0 ? 'erro' : 'acerto' });
    registrarAcao('puzzle', score > 0);
    if (score > 0) primeiraVitoria(localStorage);
    savePuzzleState(kv(), ns);
    setDelta(ns.rating - state.rating);
    setState(ns);
    gravarDominio(kv(), run.current.theme, score >= 0.5);
    marcarAula('puzzles');
    if (score >= 0.5 && pz.id.startsWith(PREFIXO_ERRO)) {
      registrarAcao('puzzle', true); // vingança: acertar um erro antigo vale XP dobrado
      const c = curarErro(kv(), pz.id);
      setToast(c.novo ? `Erro curado! Você acertou um lance que já tinha errado (XP em dobro). Erros curados: ${c.total}.` : 'Vingança! Você acertou um lance que já tinha errado. XP em dobro.');
    }
    const f = fluxo.current;
    f.hist = [...f.hist, { ok: score >= 0.75, ms: Date.now() - run.current.start }].slice(-5);
    const aj = ajustarFluxo(f.hist, f.desloc);
    if (aj.motivo) { f.desloc = aj.desloc; f.hist = []; setToast(MSG_FLUXO[aj.motivo]); }
    const progress = getProgress();
    void progress.registerActivity(new Date(), minutesSince(run.current.start), 1).catch(() => {});
    if (score === 0 && !pz.id.startsWith(PREFIXO_ERRO)) {
      void progress.addMistake({ fen: pz.fen, bestMove: pz.moves[0], theme: run.current.theme }).catch(() => {});
    }
  }

  function onMove(from: string, to: string, promo?: string) {
    if (!puzzle || phase !== 'play') return;
    const uci = toUci(from, to, promo);
    const res = checkMove(puzzle, step, uci);
    if (!res.correct) {
      registrarErro(to);
      run.current.stepFailed = true;
      if (!run.current.failed) { run.current.failed = true; settle(puzzle, creditoPuzzle({ errou: true, camadas: run.current.camadas, passosCertos: step / 2 })); contarCombo(false); }
      const quase = msgQuaseAcerto(step / 2, Math.ceil(puzzle.moves.length / 2));
      setMsg({ text: quase ?? `${frase('quase', seed.current)} Tente outro lance.`, mood: 'alerta' });
      setTick((t) => t + 1); // volta a peça para o lugar
      return;
    }
    const after = applyUciFen(fen, uci);
    if (after) { setFen(after); setLast([from, to]); }
    setHint(0);
    run.current.marks.push(run.current.stepFailed ? 'fail' : run.current.stepHinted ? 'hint' : 'ok');
    run.current.stepFailed = false; run.current.stepHinted = false;
    if (res.finished) {
      const score = creditoPuzzle({ errou: run.current.failed, camadas: run.current.camadas, passosCertos: step / 2 });
      settle(puzzle, score);
      if (!run.current.failed) contarCombo(true, to);
      setPhase('done');
      setMsg({ text: run.current.failed ? 'Resolvido! Na próxima, pense antes de mexer.' : frase('acerto', seed.current), mood: 'feliz' });
      return;
    }
    setPhase('wait');
    setMsg({ text: 'Isso! Agora o adversário responde…', mood: 'feliz' });
    const reply = res.reply!;
    later(() => {
      const f2 = applyUciFen(after ?? fen, reply);
      if (f2) { setFen(f2); setLast([reply.slice(0, 2), reply.slice(2, 4)]); }
      setStep(step + 2);
      setPhase('play');
      setMsg({ text: 'Continue! Qual é o próximo lance?', mood: 'neutro' });
      setTick((t) => t + 1);
    }, 500);
  }

  function showHint() {
    if (!puzzle) return;
    // Dica em 3 camadas: tema → peça → casa. Cada camada reduz o crédito, nunca zera.
    const camada = Math.min(3, hint + 1);
    if (camada === hint) return;
    run.current.hinted = true;
    run.current.stepHinted = true;
    run.current.camadas = Math.max(run.current.camadas, camada);
    setHint(camada);
    const textos = ['', `Dica 1 de 3: pense em ${themeName(run.current.theme || puzzle.themes[0] || '').toLowerCase()}.`, 'Dica 2 de 3: mexa a peça destacada.', 'Dica 3 de 3: a seta mostra o destino.'];
    setMsg({ text: textos[camada], mood: 'neutro' });
  }

  function showSolution() {
    if (!puzzle) return;
    if (!run.current.failed) { run.current.failed = true; settle(puzzle, 0); contarCombo(false); }
    const total = Math.ceil(puzzle.moves.length / 2);
    while (run.current.marks.length < total) run.current.marks.push('fail');
    const rest = puzzle.moves.slice(step);
    const line = sanLine(fen, rest, sanPt).join('  ');
    setArrow([puzzle.moves[step].slice(0, 2), puzzle.moves[step].slice(2, 4)]);
    setPhase('done');
    setMsg({ text: `${frase('revela', seed.current)} Solução: ${line}`, mood: 'neutro' });
  }

  const dests = useMemo(() => (phase === 'play' ? legalDests(fen) : new Map<string, string[]>()), [fen, phase, tick]);
  const highlights = hint >= 2 && puzzle && puzzle.moves[step] ? [{ square: puzzle.moves[step].slice(0, 2), tone: 'yellow' as const }] : undefined;
  const dicaSeta = hint >= 3 && puzzle && puzzle.moves[step] && phase === 'play' ? [puzzle.moves[step].slice(0, 2), puzzle.moves[step].slice(2, 4)] as [string, string] : null;
  const seta = arrow ?? dicaSeta;
  const arrows = seta ? [{ from: seta[0], to: seta[1], tone: arrow ? 'green' as const : 'yellow' as const }] : undefined;
  const choices = useMemo(() => (pool ? themeChoices(pool, weak) : []), [pool, weak]);

  if (error) return <EmptyState title="Não deu para carregar" text={error} mood="alerta" action={<Button onClick={() => location.reload()}>Tentar de novo</Button>} />;
  if (!pool || !state) return <Skeleton height="320px" label="Carregando puzzles" />;

  async function compartilhar() {
    let streak = 0;
    try { streak = await getProgress().streak(); } catch { /* sem sequência no texto */ }
    const marks = run.current.marks.length ? run.current.marks : (['fail'] as StepMark[]);
    const out = await shareText(challengeShareText({ marks, streak, date: new Date() }));
    if (out === 'copied') setToast('Copiado!');
    else if (out === 'failed') setToast('Não consegui compartilhar agora.');
  }

  const pick = (th: string | undefined) => { setTheme(th); next(pool, state, th); };

  return (
    <>
      <div class="stats">
        {lerTela().pontosPuzzle && <span>Seu rating: <strong>{state.rating}</strong>{delta !== null && delta !== 0 && <> <span class={`rating-delta ${delta > 0 ? 'rating-delta--up' : 'rating-delta--down'}`}>{delta > 0 ? `+${delta}` : delta}</span></>}</span>}
        <span>Hoje: <strong>{state.day.solved}</strong>/{state.day.count} resolvidos</span>
      </div>
      <div class="chips" role="group" aria-label="Tema">
        <button type="button" class="chip" aria-pressed={!theme} onClick={() => pick(undefined)}>Todos</button>
        {choices.map((c) => (
          <button key={c.id} type="button" class={`chip${c.weak ? ' chip--weak' : ''}`} aria-pressed={theme === c.id} onClick={() => pick(c.id)}>
            {themeName(c.id)}{c.weak && <span class="chip__tag">fraco</span>}
          </button>
        ))}
      </div>
      {exhausted || !puzzle ? (
        <EmptyState title={meusErros ? 'Sem erros para treinar' : 'Acabaram os puzzles'} text={meusErros ? 'Jogue e analise partidas: os lances em que você errou viram puzzles aqui.' : theme ? 'Você já fez todos deste tema. Escolha outro tema.' : 'Você já fez todos os puzzles disponíveis. Volte amanhã!'} mood="feliz" />
      ) : (
        <>
          <div class="turn">Puzzle{lerTela().pontosPuzzle ? ` ${puzzle.rating}` : ''}{phase === 'done' && ` · ${puzzle.themes.slice(0, 3).map(themeName).join(' · ')}`}<ComboMedidor n={combo.n} quase={combo.quase} /></div>
          <Board
            fen={fen}
            orientation={puzzle.color}
            lastMove={last}
            movable={phase === 'play' ? puzzle.color : undefined}
            dests={dests}
            onMove={onMove}
            highlights={highlights}
            arrows={arrows}
            label="Tabuleiro do puzzle"
            sobre={<>
              {combo.onda && <OndaCasa key={combo.onda.k} casa={combo.onda.sq} orientacao={puzzle.color} />}
              {combo.perfeito > 0 && <Perfeito key={combo.perfeito} />}
              {phase === 'done' && !run.current.failed && <ResolvidoFx key={puzzle.id} />}
            </>}
          />
          <TextMoves fen={fen} enabled={phase === 'play'} onMove={onMove} />
          <CoachBubble text={msg.text} mood={msg.mood} thinking={phase === 'intro'} />
          {phase === 'done' ? (
            <div class="stack">
              {challenge && <Button full variant="secondary" onClick={() => void compartilhar()}>Compartilhar resultado</Button>}
              <Button full variant="ghost" onClick={() => void compartilharCartao(fen, fraseDoCartao(Date.now()), puzzle.color).then((o) => { if (o === 'copied') setToast('Copiado!'); else if (o === 'failed') setToast('Não consegui compartilhar agora.'); })}>Compartilhar posição (imagem)</Button>
              <Button full onClick={() => next(pool, state, theme)}>Próximo puzzle</Button>
            </div>
          ) : (
            <div class="actions">
              <Button variant="secondary" onClick={showHint} disabled={phase !== 'play' || hint >= 3}>{hint === 0 ? 'Dica' : `Dica ${Math.min(3, hint + 1)}/3`}</Button>
              <Button variant="ghost" onClick={showSolution} disabled={phase !== 'play'}>Ver solução</Button>
            </div>
          )}
        </>
      )}
      {toast && <Toast message={toast} tone={toast === 'Copiado!' ? 'ok' : 'warn'} onClose={() => setToast('')} autoCloseMs={3000} />}
    </>
  );
}
