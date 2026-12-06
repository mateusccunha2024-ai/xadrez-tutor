import { registrarErro } from '../../ui/mapaCalor';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, TextMoves, Button, Card, CoachBubble, Skeleton, EmptyState, Icone } from '../../ui';
import { checkMove, pickPuzzle, type Puzzle } from '../../content/puzzles';
import { getProgress, getPuzzles } from '../../services';
import { applyUciFen, kv, legalDests, toUci } from './logic';
import {
  MODES, botScoreAt, duelResult, fmtClock, loadRecords, modeInfo, saveRecord, simulateBot, targetRating,
  type Records, type RushMode,
} from './rush';

type Phase = 'menu' | 'intro' | 'play' | 'wait' | 'over';

export default function RushTab() {
  const [pool, setPool] = useState<Puzzle[] | null>(null);
  const [error, setError] = useState('');
  const [startRating, setStartRating] = useState(800);
  const [records, setRecords] = useState<Records>(() => loadRecords(kv()));
  const [mode, setMode] = useState<RushMode>('r3');
  const [phase, setPhase] = useState<Phase>('menu');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [fen, setFen] = useState('');
  const [last, setLast] = useState<[string, string] | undefined>();
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [msg, setMsg] = useState('');
  const [tick, setTick] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const run = useRef({ step: 0, solved: 0, lives: 3, used: new Set<string>(), t0: 0, bot: [] as number[], over: false });
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [p, prof] = await Promise.all([getPuzzles(), getProgress().getProfile()]);
        if (!alive) return;
        setPool(p); setStartRating(Math.max(600, Math.min(1800, prof.ratingEstimado || 800)));
      } catch (e) { if (alive) setError(e instanceof Error ? e.message : 'Erro ao carregar os puzzles'); }
    })();
    return () => { alive = false; };
  }, []);

  const info = modeInfo(mode);
  const timed = info.seconds !== null;

  // relógio (modos com tempo) e placar do bot
  useEffect(() => {
    if (!timed || (phase !== 'play' && phase !== 'wait' && phase !== 'intro')) return;
    const id = window.setInterval(() => {
      const el = (Date.now() - run.current.t0) / 1000;
      setElapsed(el);
      if (mode === 'duelo') setBotScore(botScoreAt(run.current.bot, el));
      if (el >= (info.seconds ?? 0)) finish();
    }, 250);
    return () => clearInterval(id);
  }, [phase === 'menu' || phase === 'over', mode]);

  function finish() {
    if (run.current.over) return;
    run.current.over = true;
    timers.current.forEach(clearTimeout); timers.current = [];
    const r = saveRecord(kv(), mode, run.current.solved);
    setRecords(r.records); setIsNew(r.isNew);
    if (mode === 'duelo') setBotScore(botScoreAt(run.current.bot, info.seconds ?? 180));
    setPhase('over');
  }

  function nextPuzzle() {
    if (!pool || run.current.over) return;
    const pz = pickPuzzle({ rating: targetRating(startRating, run.current.solved), excludeIds: run.current.used }, pool)
      ?? pickPuzzle({ rating: targetRating(startRating, run.current.solved) }, pool);
    if (!pz) { finish(); return; }
    run.current.used.add(pz.id); run.current.step = 0;
    setPuzzle(pz); setFen(pz.preFen); setLast(undefined); setPhase('intro');
    later(() => {
      if (run.current.over) return;
      setFen(pz.fen); setLast([pz.opponentMove.slice(0, 2), pz.opponentMove.slice(2, 4)]);
      setPhase('play'); setTick((t) => t + 1);
    }, 350);
  }

  function start(m: RushMode) {
    setMode(m); setScore(0); setBotScore(0); setElapsed(0); setIsNew(false); setMsg('');
    const mi = modeInfo(m);
    setLives(mi.lives ?? 0);
    run.current = { step: 0, solved: 0, lives: mi.lives ?? 0, used: new Set(), t0: Date.now(), bot: m === 'duelo' ? simulateBot(startRating, mi.seconds ?? 180) : [], over: false };
    nextPuzzle();
  }

  function onMove(from: string, to: string, promo?: string) {
    if (!puzzle || phase !== 'play') return;
    const uci = toUci(from, to, promo);
    const res = checkMove(puzzle, run.current.step, uci);
    if (!res.correct) {
      registrarErro(to);
      setMsg('Errou!');
      if (info.lives !== null) {
        run.current.lives -= 1; setLives(run.current.lives);
        if (run.current.lives <= 0) { finish(); return; }
      }
      setPhase('wait');
      later(nextPuzzle, 400);
      return;
    }
    const after = applyUciFen(fen, uci);
    if (after) { setFen(after); setLast([from, to]); }
    if (res.finished) {
      run.current.solved += 1; setScore(run.current.solved); setMsg('Acertou!');
      setPhase('wait');
      later(nextPuzzle, 250);
      return;
    }
    setPhase('wait');
    const reply = res.reply!;
    later(() => {
      const f2 = applyUciFen(after ?? fen, reply);
      if (f2) { setFen(f2); setLast([reply.slice(0, 2), reply.slice(2, 4)]); }
      run.current.step += 2; setPhase('play'); setTick((t) => t + 1);
    }, 300);
  }

  const dests = useMemo(() => (phase === 'play' ? legalDests(fen) : new Map<string, string[]>()), [fen, phase, tick]);

  if (error) return <EmptyState title="Não deu para carregar" text={error} mood="alerta" action={<Button onClick={() => location.reload()}>Tentar de novo</Button>} />;
  if (!pool) return <Skeleton height="320px" label="Carregando puzzles" />;

  if (phase === 'menu') {
    return (
      <>
        <p class="muted">Os puzzles ficam mais difíceis a cada acerto. Errar não trava: segue para o próximo.</p>
        {MODES.map((m) => (
          <Card key={m.id} title={m.label}>
            <p>{m.desc}</p>
            <div class="stats"><span>Recorde: <strong>{records[m.id] ?? 0}</strong></span><Button size="sm" onClick={() => start(m.id)}>Começar</Button></div>
          </Card>
        ))}
      </>
    );
  }

  if (phase === 'over') {
    const res = mode === 'duelo' ? duelResult(score, botScore) : null;
    const title = res === 'win' ? 'Você venceu o bot!' : res === 'lose' ? 'O bot venceu desta vez' : res === 'draw' ? 'Empate com o bot' : `Fim: ${score} ${score === 1 ? 'acerto' : 'acertos'}`;
    return (
      <>
        <CoachBubble text={`${title}${isNew ? ' Novo recorde!' : ''}`} mood={res === 'lose' ? 'alerta' : 'feliz'} />
        <div class="stats"><span>Seus acertos: <strong>{score}</strong></span>{mode === 'duelo' && <span>Bot: <strong>{botScore}</strong></span>}<span>Recorde: <strong>{records[mode] ?? 0}</strong></span></div>
        <div class="actions">
          <Button variant="secondary" onClick={() => setPhase('menu')}>Menu</Button>
          <Button onClick={() => start(mode)}>Jogar de novo</Button>
        </div>
      </>
    );
  }

  const left = (info.seconds ?? 0) - elapsed;
  return (
    <>
      <div class="stats" aria-live="off">
        <span>{info.label}</span>
        {timed && <span class="rush__clock">Tempo: <strong>{fmtClock(left)}</strong></span>}
        {info.lives !== null && <span>Vidas: <strong class="vidas">{Array.from({ length: Math.max(0, lives) }, (_, i) => <Icone key={i} de="heart" size={14} />)}</strong></span>}
      </div>
      <div class="rush__score">
        <span>Você: <strong>{score}</strong></span>
        {mode === 'duelo' && <span>Bot: <strong>{botScore}</strong></span>}
      </div>
      {puzzle && (
        <>
          <Board fen={fen} orientation={puzzle.color} lastMove={last} movable={phase === 'play' ? puzzle.color : undefined} dests={dests} onMove={onMove} label="Tabuleiro da corrida" />
          <TextMoves fen={fen} enabled={phase === 'play'} onMove={onMove} />
        </>
      )}
      <p class="muted" role="status">{msg}</p>
      <Button variant="ghost" onClick={finish}>Encerrar</Button>
    </>
  );
}
