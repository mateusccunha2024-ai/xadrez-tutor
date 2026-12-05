import { useEffect, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, CoachBubble } from '../../ui';
import { getProgress } from '../../services';
import {
  VISION_SECONDS, applyScore, displaySquares, endMessage, loadRecords, otherOrientation, pickSquare, saveRecords,
  type Orientation,
} from './vision';

type Phase = 'intro' | 'play' | 'done';
const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';
const SIDE: Record<Orientation, string> = { white: 'brancas', black: 'pretas' };

export default function VisionTab() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [orientation, setOrientation] = useState<Orientation>('white');
  const [records, setRecords] = useState(loadRecords);
  const [target, setTarget] = useState('e4');
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [left, setLeft] = useState(VISION_SECONDS);
  const [flash, setFlash] = useState<{ wrong?: string; right: string; ok: boolean } | null>(null);
  const [focus, setFocus] = useState('e4');
  const [result, setResult] = useState<{ text: string; isRecord: boolean } | null>(null);
  const run = useRef({ endAt: 0, score: 0, misses: 0, locked: false, start: 0, orientation: 'white' as Orientation });
  const timers = useRef<number[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  function start(o: Orientation) {
    const r = run.current;
    r.score = 0; r.misses = 0; r.locked = false; r.start = Date.now(); r.endAt = r.start + VISION_SECONDS * 1000; r.orientation = o;
    const first = pickSquare(null);
    setOrientation(o); setScore(0); setMisses(0); setLeft(VISION_SECONDS); setFlash(null); setResult(null);
    setTarget(first); setFocus(first); setPhase('play');
  }

  // relógio da rodada
  useEffect(() => {
    if (phase !== 'play') return;
    const id = window.setInterval(() => {
      const ms = run.current.endAt - Date.now();
      if (ms <= 0) { clearInterval(id); void finish(); } else setLeft(Math.ceil(ms / 1000));
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  async function finish() {
    const r = run.current;
    const { records: next, isRecord } = applyScore(loadRecords(), r.orientation, r.score);
    if (isRecord) saveRecords(next);
    setRecords(next);
    setResult({ text: endMessage(r.score, r.misses, isRecord), isRecord });
    setFlash(null);
    setLeft(0);
    setPhase('done');
    const minutes = Math.max(1, Math.round((Date.now() - r.start) / 60000));
    try { await getProgress().registerActivity(new Date(), minutes, r.score); } catch { /* progresso é opcional */ }
  }

  function tap(sq: string) {
    const r = run.current;
    if (phase !== 'play' || r.locked) return;
    setFocus(sq);
    if (sq === target) {
      r.score++; setScore(r.score);
      const next = pickSquare(target);
      setFlash({ right: sq, ok: true });
      r.locked = true;
      later(() => { r.locked = false; setFlash(null); setTarget(next); }, 150);
    } else {
      r.misses++; setMisses(r.misses);
      setFlash({ wrong: sq, right: target, ok: false });
      r.locked = true;
      const next = pickSquare(target);
      later(() => { r.locked = false; setFlash(null); setTarget(next); }, 800);
    }
  }

  const squares = displaySquares(orientation);
  function onKey(e: KeyboardEvent, i: number) {
    const d: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 };
    const step = d[e.key];
    if (!step) return;
    const j = i + step;
    if (j < 0 || j > 63 || (Math.abs(step) === 1 && Math.floor(j / 8) !== Math.floor(i / 8))) return;
    e.preventDefault();
    setFocus(squares[j]);
    (gridRef.current?.children[j] as HTMLElement | undefined)?.focus();
  }

  const playing = phase === 'play';
  const label = (s: string) => `casa ${s}`;

  return (
    <div class="stack">
      {phase === 'intro' && (
        <CoachBubble mood="feliz" text={`Vou pedir uma casa e você toca nela no tabuleiro vazio. Você tem ${VISION_SECONDS} segundos. Quanto mais casas, melhor a sua visão!`} />
      )}
      {playing && (
        <>
          <div class="stats" aria-live="off">
            <span>Acertos <strong>{score}</strong></span>
            <span>Erros <strong>{misses}</strong></span>
            <span>Tempo <strong>{left}s</strong></span>
          </div>
          <div class="vision__ask" role="status" aria-live="polite">
            Toque em <strong>{target}</strong>
          </div>
        </>
      )}
      <div class="vision__stage">
        <Board fen={EMPTY_FEN} orientation={orientation} label={`Tabuleiro vazio, visto das ${SIDE[orientation]}`} />
        <div class="vision__grid" ref={gridRef} role="group" aria-label="Casas do tabuleiro">
          {squares.map((s, i) => {
            const cls = flash?.wrong === s ? ' vision__sq--bad' : flash?.right === s ? (flash.ok ? ' vision__sq--ok' : ' vision__sq--show') : '';
            return (
              <button
                key={s}
                type="button"
                class={`vision__sq${cls}`}
                aria-label={label(s)}
                tabIndex={s === focus ? 0 : -1}
                disabled={!playing}
                onClick={() => tap(s)}
                onKeyDown={(e) => onKey(e as KeyboardEvent, i)}
              />
            );
          })}
        </div>
      </div>
      {phase === 'intro' && (
        <>
          <p class="muted">Recorde: brancas {records.white} · pretas {records.black}</p>
          <div class="actions">
            <Button size="lg" onClick={() => start('white')}>Jogar de brancas</Button>
            <Button size="lg" variant="secondary" onClick={() => start('black')}>Jogar de pretas</Button>
          </div>
        </>
      )}
      {phase === 'done' && result && (
        <>
          <CoachBubble mood={result.isRecord ? 'feliz' : 'neutro'} text={result.text} />
          <Card tone="accent" title="Fim da rodada">
            <div class="stack">
              <p>{score} {score === 1 ? 'acerto' : 'acertos'}, {misses} {misses === 1 ? 'erro' : 'erros'} (vistas das {SIDE[orientation]}).</p>
              <p class="muted">Recorde: brancas {records.white} · pretas {records.black}</p>
              <Button size="lg" full onClick={() => start(otherOrientation(orientation))}>Jogar de {SIDE[otherOrientation(orientation)]}</Button>
              <Button variant="secondary" full onClick={() => start(orientation)}>Repetir de {SIDE[orientation]}</Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
