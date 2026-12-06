import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoveReview } from '../../analysis';
import { avalTexto, compararComMelhor, explainBest, explainRefutation, type Aval } from '../../analysis/explain';
import { pvSteps, type PvStep } from '../../analysis/moments';
import { sanPt } from '../../coach';
import { Button, CoachBubble } from '../../ui';
import type { ArrowShape } from '../../ui/board-logic';
import { getEngine } from '../../services';

const DEPTH = 10;
const BEST_PLIES = 6;
const ALT_PLIES = 5;
const BAD = ['imprecisao', 'erro', 'capivarada'];

export interface ExplainView { fen: string; arrows: ArrowShape[]; last?: [string, string] }

interface LineVM {
  steps: PvStep[];
  /** Posição de partida da variante. */
  start: string;
  aval: Aval;
  texto: string;
  tone: ArrowShape['tone'];
}
interface Data { best: LineVM | null; alts: LineVM[]; refut: LineVM | null }

type Sel = { k: 'best' } | { k: 'alt'; i: number } | { k: 'refut' } | null;

// Uma análise do motor por vez (o motor interrompe a anterior se chegar outra).
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => undefined);
  return p;
}
const cache = new Map<string, Data>();

async function load(m: MoveReview): Promise<Data> {
  const key = `${m.fenBefore}|${m.uci}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const engine = await getEngine();
  const r = await serial(() => engine.analyze(m.fenBefore, { depth: DEPTH, multiPv: 4 }));
  const lines = r.lines?.length ? r.lines : r.bestMove ? [{ uci: r.bestMove, scoreCp: r.scoreCp, mate: r.mate, pv: r.pv }] : [];
  const mk = (l: (typeof lines)[number], plies: number): { steps: PvStep[]; a: Aval } => ({
    steps: pvSteps(m.fenBefore, l.pv?.length ? l.pv : [l.uci], plies),
    a: { cp: l.scoreCp, mate: l.mate },
  });
  let best: LineVM | null = null;
  const alts: LineVM[] = [];
  const bestA = lines[0] ? { cp: lines[0].scoreCp, mate: lines[0].mate } : null;
  lines.forEach((l, i) => {
    const { steps, a } = mk(l, i === 0 ? BEST_PLIES : ALT_PLIES);
    if (!steps.length || !bestA) return;
    const pvUci = steps.map((s) => s.from + s.to);
    if (i === 0) {
      best = { steps, start: m.fenBefore, aval: a, tone: 'green', texto: explainBest(m.fenBefore, l.uci, l.pv?.length ? l.pv : pvUci, sanPt) };
    } else {
      const frase = compararComMelhor(bestA, a);
      alts.push({ steps, start: m.fenBefore, aval: a, tone: 'blue', texto: `${sanPt(steps[0].san)}: ${frase}.` });
    }
  });
  let refut: LineVM | null = null;
  if (BAD.includes(m.classificacao) && m.bestMoveUci !== m.uci) {
    try {
      const a = await serial(() => engine.analyze(m.fenAfter, { depth: DEPTH }));
      if (a.pv.length) {
        const steps = pvSteps(m.fenBefore, [m.uci, ...a.pv], BEST_PLIES);
        if (steps.length > 1) {
          refut = { steps, start: m.fenBefore, aval: { cp: a.scoreCp, mate: a.mate }, tone: 'red', texto: explainRefutation(m.fenBefore, m.uci, a.pv, sanPt) };
        }
      }
    } catch { /* sem refutação */ }
  }
  const d = { best, alts, refut };
  cache.set(key, d);
  return d;
}

/** "Análise com o professor": por que o melhor lance é o melhor, outras opções e refutação do lance ruim. */
export function ExplainPanel({ m, onView }: { m: MoveReview; onView: (v: ExplainView | null) => void }) {
  const [data, setData] = useState<Data | null>(() => cache.get(`${m.fenBefore}|${m.uci}`) ?? null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<Sel>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; onView(null); }, []);

  useEffect(() => {
    if (data) return;
    const t = setTimeout(() => {
      load(m).then((d) => { if (alive.current) setData(d); }).catch(() => { if (alive.current) setFailed(true); });
    }, 250);
    return () => clearTimeout(t);
  }, []);

  const line: LineVM | null = !data ? null : sel?.k === 'best' ? data.best : sel?.k === 'alt' ? data.alts[sel.i] ?? null : sel?.k === 'refut' ? data.refut : null;

  useEffect(() => {
    if (!line) { onView(null); return; }
    const cur = step > 0 ? line.steps[step - 1] : null;
    const next = line.steps[step] ?? cur;
    onView({
      fen: cur ? cur.fen : line.start,
      last: cur ? [cur.from, cur.to] : undefined,
      arrows: next ? [{ from: next.from, to: next.to, tone: line.tone }] : [],
    });
  }, [line, step]);

  useEffect(() => {
    if (!playing || !line) return;
    if (step >= line.steps.length) { setPlaying(false); return; }
    const t = setTimeout(() => setStep((s) => s + 1), 1200);
    return () => clearTimeout(t);
  }, [playing, step, line]);

  function pick(s: Sel) { setSel(s); setStep(0); setPlaying(s !== null); }

  const isBest = m.bestMoveUci === m.uci;
  const bestSan = data?.best ? sanPt(data.best.steps[0].san) : m.bestMoveSan ? sanPt(m.bestMoveSan) : '';
  const text = useMemo(() => {
    if (!data) return undefined;
    if (sel?.k === 'alt') return data.alts[sel.i]?.texto;
    if (sel?.k === 'refut') return data.refut?.texto;
    return data.best?.texto;
  }, [data, sel]);
  const mood = sel?.k === 'refut' ? 'alerta' : 'feliz';

  if (failed) return <p class="muted">Não consegui explicar este lance agora.</p>;
  return (
    <section class="stack xp" aria-label="Análise com o professor">
      <h3 class="sec-title">{isBest ? 'Por que este é o melhor' : `Por que o melhor era ${bestSan || 'outro lance'}`}</h3>
      <CoachBubble text={text} mood={data ? mood : 'pensando'} thinking={!data} />
      {data && (
        <>
          {data.best && (
            <div class="row">
              <Button variant={sel?.k === 'best' ? 'primary' : 'secondary'} onClick={() => pick({ k: 'best' })}>Ver linha</Button>
              <span class="muted xp__ev">{avalTexto(data.best.aval)}</span>
            </div>
          )}
          {line && (
            <div class="stack xp__ctl">
              <ol class="xp__pv" aria-label="Variante">
                {line.steps.map((s, i) => (
                  <li key={i}>
                    <button type="button" class="xp__step" aria-pressed={step === i + 1} onClick={() => { setPlaying(false); setStep(i + 1); }}>{sanPt(s.san)}</button>
                  </li>
                ))}
              </ol>
              <div class="row">
                <Button variant="secondary" aria-label="Lance anterior da variante" disabled={step === 0} onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}>‹</Button>
                <Button variant="secondary" aria-label={playing ? 'Pausar' : 'Tocar variante'} onClick={() => { if (!playing && step >= line.steps.length) setStep(0); setPlaying((p) => !p); }}>{playing ? 'Pausar' : 'Tocar'}</Button>
                <Button variant="secondary" aria-label="Próximo lance da variante" disabled={step >= line.steps.length} onClick={() => { setPlaying(false); setStep((s) => Math.min(line.steps.length, s + 1)); }}>›</Button>
                <Button variant="ghost" onClick={() => pick(null)}>Voltar à partida</Button>
              </div>
            </div>
          )}

          {data.alts.length > 0 && (
            <>
              <h3 class="sec-title">Outras opções</h3>
              <ul class="xp__alts">
                {data.alts.map((a, i) => (
                  <li key={i}>
                    <button type="button" class="xp__alt" aria-pressed={sel?.k === 'alt' && sel.i === i} onClick={() => pick({ k: 'alt', i })}>
                      <strong>{sanPt(a.steps[0].san)}</strong>
                      <span class="xp__ev">{avalTexto(a.aval)}</span>
                      <span class="muted">{a.texto.slice(a.texto.indexOf(':') + 2)}</span>
                      <span class="muted xp__var">{a.steps.map((s) => sanPt(s.san)).join(' ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {data.refut && (
            <>
              <h3 class="sec-title">Por que o seu lance foi ruim</h3>
              <div class="row">
                <Button variant={sel?.k === 'refut' ? 'primary' : 'secondary'} onClick={() => pick({ k: 'refut' })}>Ver o que acontece</Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
