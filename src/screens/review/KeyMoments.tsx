import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoveReview } from '../../analysis';
import { scoreToCp } from '../../analysis/classify';
import { applyMove, judgeRetry, legalDests, pvSteps, retryFeedback, retryLoss, type PvStep, type RetryVerdict } from '../../analysis/moments';
import { sanPt } from '../../coach';
import { Board, Button, Card, CoachBubble, MoveBadge } from '../../ui';
import type { PromoPiece } from '../../ui/board-logic';
import { getEngine } from '../../services';
import { pairLabel } from './state';
import { ExplainPanel, type ExplainView } from './Explain';

type Mode =
  | { k: 'idle' }
  | { k: 'retry'; fen: string; busy: boolean; verdict: RetryVerdict | null; played: string | null }
  | { k: 'explain' }
  | { k: 'plan'; busy: boolean; steps: PvStep[]; i: number; fail: boolean };

const PLAN_DEPTH = 12;

/** Seção "Momentos-chave": tentar de novo o lance errado e ver o melhor plano. */
export function KeyMoments({ moments }: { moments: MoveReview[] }) {
  if (!moments.length) return null;
  return (
    <section aria-labelledby="km-h" class="stack">
      <h2 id="km-h" class="sec-title">Momentos-chave</h2>
      {moments.map((m) => <Moment key={m.ply} m={m} />)}
    </section>
  );
}

function Moment({ m }: { m: MoveReview }) {
  const [mode, setMode] = useState<Mode>({ k: 'idle' });
  const [view, setView] = useState<ExplainView | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const orientation = m.cor === 'w' ? 'white' : 'black';
  const bestSan = m.bestMoveSan ? sanPt(m.bestMoveSan) : null;

  // Animação da PV: avança um lance a cada 1,2 s.
  const planKey = mode.k === 'plan' && !mode.busy && !mode.fail ? mode.i : -1;
  useEffect(() => {
    if (mode.k !== 'plan' || mode.busy || mode.fail || mode.i >= mode.steps.length) return;
    const t = setTimeout(() => setMode((p) => (p.k === 'plan' ? { ...p, i: p.i + 1 } : p)), 1200);
    return () => clearTimeout(t);
  }, [planKey]);

  const dests = useMemo(() => (mode.k === 'retry' ? legalDests(mode.fen) : undefined), [mode.k === 'retry' ? mode.fen : '']);

  async function tryMove(from: string, to: string, promo?: PromoPiece) {
    const r = applyMove(m.fenBefore, from, to, promo);
    if (!r) return;
    setMode({ k: 'retry', fen: r.fen, busy: true, verdict: null, played: r.uci });
    let loss: number | null = null;
    const g = new Chess(r.fen);
    const bestMover = m.cor === 'w' ? m.scoreBefore : -m.scoreBefore;
    if (g.isCheckmate()) loss = 0;
    else if (g.isDraw() || g.isStalemate()) loss = Math.max(0, bestMover);
    else if (r.uci.slice(0, 4) !== (m.bestMoveUci ?? '').slice(0, 4)) {
      try {
        const a = await (await getEngine()).analyze(r.fen, { depth: PLAN_DEPTH - 2 });
        loss = retryLoss(bestMover, scoreToCp(a.scoreCp, a.mate));
      } catch { loss = null; }
    }
    if (!alive.current) return;
    setMode({ k: 'retry', fen: r.fen, busy: false, verdict: judgeRetry(r.uci, m.bestMoveUci, loss), played: r.uci });
  }

  async function showPlan() {
    setMode({ k: 'plan', busy: true, steps: [], i: 0, fail: false });
    try {
      const a = await (await getEngine()).analyze(m.fenBefore, { depth: PLAN_DEPTH });
      const steps = pvSteps(m.fenBefore, a.pv, 5);
      if (!alive.current) return;
      setMode({ k: 'plan', busy: false, steps, i: 0, fail: steps.length === 0 });
    } catch {
      if (alive.current) setMode({ k: 'plan', busy: false, steps: [], i: 0, fail: true });
    }
  }

  let fen = m.fenBefore;
  let arrows: { from: string; to: string; tone: 'green' }[] = [];
  let last: [string, string] | undefined;
  if (mode.k === 'retry') fen = mode.fen;
  if (mode.k === 'plan' && mode.steps.length) {
    const cur = mode.steps[Math.min(mode.i, mode.steps.length) - 1];
    if (cur) { fen = cur.fen; last = [cur.from, cur.to]; }
    const next = mode.steps[mode.i];
    if (next) arrows = [{ from: next.from, to: next.to, tone: 'green' }];
    else if (cur) arrows = [{ from: cur.from, to: cur.to, tone: 'green' }];
  }
  if (mode.k === 'explain' && view) { fen = view.fen; arrows = view.arrows as typeof arrows; last = view.last; }
  const retrying = mode.k === 'retry' && mode.verdict === null && !mode.busy;
  const feedback = mode.k === 'retry' && mode.verdict ? retryFeedback(mode.verdict, bestSan) : null;

  return (
    <Card>
      <div class="stack">
        <div class="row">
          <MoveBadge kind={m.classificacao} />
          <strong>{m.cor === 'w' ? 'Brancas' : 'Pretas'} {pairLabel(m.ply)} {sanPt(m.san)}</strong>
        </div>
        {mode.k !== 'idle' && (
          <Board
            fen={fen}
            orientation={orientation}
            arrows={arrows}
            lastMove={last}
            movable={retrying ? orientation : undefined}
            dests={retrying ? dests : undefined}
            onMove={(f, t, p) => void tryMove(f, t, p)}
            label={`Posição antes do lance ${pairLabel(m.ply)} ${sanPt(m.san)}`}
          />
        )}
        {mode.k === 'explain' && <ExplainPanel m={m} onView={setView} />}
        {mode.k === 'retry' && (
          <>
            {mode.busy && <p class="muted" aria-live="polite">Conferindo seu lance…</p>}
            {!mode.busy && !mode.verdict && <p class="muted">Sua vez: jogue o melhor lance nesta posição.</p>}
            {feedback && <CoachBubble mood={mode.verdict === 'errado' ? 'alerta' : 'feliz'} text={feedback} />}
          </>
        )}
        {mode.k === 'plan' && (
          <p class="muted" aria-live="polite">
            {mode.busy ? 'Pensando no melhor plano…' : mode.fail ? 'Não consegui calcular o plano agora.' : `Melhor plano: ${mode.steps.map((s) => sanPt(s.san)).join(' ')}${mode.i < mode.steps.length ? ` (lance ${mode.i + 1} de ${mode.steps.length})` : ''}`}
          </p>
        )}
        <div class="row">
          <Button variant="secondary" onClick={() => setMode({ k: 'retry', fen: m.fenBefore, busy: false, verdict: null, played: null })}>
            {mode.k === 'retry' ? 'Recomeçar' : 'Tentar de novo'}
          </Button>
          <Button variant="secondary" onClick={() => void showPlan()} disabled={mode.k === 'plan' && mode.busy}>Mostrar o melhor plano</Button>
          <Button variant="secondary" onClick={() => setMode({ k: 'explain' })} disabled={mode.k === 'explain'}>Explicar com o professor</Button>
          {mode.k !== 'idle' && <Button variant="ghost" onClick={() => { setView(null); setMode({ k: 'idle' }); }}>Fechar</Button>}
        </div>
      </div>
    </Card>
  );
}
