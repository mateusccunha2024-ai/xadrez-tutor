import type { Square } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { analyzeGame, type GameReview, type MoveReview } from '../../analysis';
import { CoachDialog, sanPt, sanTela, type CoachMessage } from '../../coach';
import { lerTela } from '../../platform/tela';
import { Board, Button, Card, CoachBubble, EmptyState, Icone, MOVE_CLASS_ORDER, MoveBadge, Skeleton } from '../../ui';
import { MOVE_CLASS } from '../../ui/moves';
import { getEngine, getProgress } from '../../services';
import {
  cacheReview, coachArrows, coachHighlights, curveIndexAt, curvePoints, getCachedReview, getReviewInput, markMistakesSaved,
  mistakeTheme, moveArrows, pairLabel, pct, resultText, reviewMistakes, trainingMistakes, type ReviewInput,
} from './state';
import { onlineComment } from './online';
import { KeyMoments } from './KeyMoments';
import { ExplainPanel, type ExplainView } from './Explain';
import '../play/play.css';
import './review.css';
import { PRIO, useVoltar } from '../../platform/voltar';
import { getSettings } from '../../platform/settings';
import { MoveRibbon } from './MoveRibbon';

const DEPTH = 10;

type Load = { s: 'loading'; done: number; total: number } | { s: 'ready'; review: GameReview } | { s: 'error' };

export default function Review() {
  const [input] = useState<ReviewInput | null>(() => getReviewInput());
  const [load, setLoad] = useState<Load>(() => {
    const i = getReviewInput();
    const cached = i ? getCachedReview(i.id) : null;
    return cached ? { s: 'ready', review: cached } : { s: 'loading', done: 0, total: (i?.moves.length ?? 0) + 1 };
  });
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(0);
  const cancelled = useRef(false);
  const t0 = useRef(Date.now());
  const ready = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    t0.current = Date.now();
    return () => {
      cancelled.current = true;
      if (ready.current) {
        const min = Math.max(1, Math.round((Date.now() - t0.current) / 60000));
        void getProgress().registerActivity(new Date(), min).catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!input || load.s === 'ready') return;
    let stop = false;
    setLoad({ s: 'loading', done: 0, total: input.moves.length + 1 });
    const analyzer = {
      analyze: async (fen: string, o: { depth?: number }) => {
        if (cancelled.current || stop) throw new Error('cancelado');
        return (await getEngine()).analyze(fen, o);
      },
    };
    analyzeGame(input.moves, analyzer, {
      depth: DEPTH,
      startFen: input.startFen,
      onProgress: (done, total) => { if (!stop && !cancelled.current) setLoad({ s: 'loading', done, total }); },
    })
      .then((review) => {
        if (stop || cancelled.current) return;
        cacheReview(input.id, review);
        setLoad({ s: 'ready', review });
      })
      .catch(() => { if (!stop && !cancelled.current) setLoad({ s: 'error' }); });
    return () => { stop = true; };
  }, [attempt]);

  // Ao ficar pronta: erros do aluno viram itens de treino (uma vez por partida).
  useEffect(() => {
    if (load.s !== 'ready' || !input) return;
    ready.current = true;
    if (input.casual) return; // partida entre amigos: só análise, sem treino nem estatística
    void saveAccuracy(input.id, Math.round(load.review.resumo.precisao[input.student]));
    const list = trainingMistakes(load.review, input.student);
    if (!list.length || markMistakesSaved(input.id)) return;
    (async () => {
      const progress = getProgress();
      let n = 0;
      for (const m of list) {
        try {
          await progress.addMistake({ fen: m.fenBefore, bestMove: m.bestMoveUci as string, theme: mistakeTheme(m) });
          n++;
        } catch { /* segue com os outros */ }
      }
      if (!cancelled.current) setSaved(n);
    })();
  }, [load.s]);

  if (!input) {
    return (
      <div class="stack">
        <h1 class="screen-title">Análise</h1>
        <EmptyState title="Nenhuma partida para analisar" text="Jogue uma partida e toque em “Analisar com o professor”." action={<Button href="#/play">Ir jogar</Button>} />
      </div>
    );
  }

  if (load.s === 'error') {
    return (
      <div class="stack">
        <h1 class="screen-title">Análise</h1>
        <EmptyState title="Não consegui analisar" text="O motor de xadrez falhou. Tente de novo." mood="alerta" action={<Button onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</Button>} />
      </div>
    );
  }

  if (load.s === 'loading') {
    const p = load.total ? Math.round((load.done / load.total) * 100) : 0;
    return (
      <div class="stack" aria-busy="true">
        <h1 class="screen-title">Análise</h1>
        <CoachBubble thinking />
        <div class="progbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label="Progresso da análise">
          <div class="progbar__fill" style={{ width: `${p}%` }} />
        </div>
        <p class="muted" aria-live="polite">Analisando lance {Math.min(load.done, load.total)} de {load.total}… ({p}%)</p>
        <Skeleton height="200px" radius="var(--r-lg)" />
      </div>
    );
  }

  return <Result input={input} review={load.review} savedCount={saved} />;
}

function Result({ input, review, savedCount }: { input: ReviewInput; review: GameReview; savedCount: number }) {
  const { lances, resumo } = review;
  const student = input.student;
  const mistakes = useMemo(() => reviewMistakes(review, student), [review, student]);
  const [sel, setSel] = useState(() => {
    const first = mistakes[0];
    return first ? first.ply - 1 : 0;
  });
  const [tutor, setTutor] = useState(false);
  const [view, setView] = useState<ExplainView | null>(null);
  const [showRibbon, setShowRibbon] = useState(() => getSettings().get().mostrarLancesNoTabuleiro);
  useEffect(() => getSettings().subscribe(() => setShowRibbon(getSettings().get().mostrarLancesNoTabuleiro)), []);

  const m = lances[sel];
  const arrows = useMemo(() => (m ? moveArrows(m) : []), [m]);
  const lastMv = useMemo<[string, string] | undefined>(() => undefined, []);
  const you = (c: 'w' | 'b') => (c === student && !input.casual ? ' (você)' : '');
  const orientation = student === 'w' ? 'white' : 'black';

  useVoltar(tutor && (() => setTutor(false)), PRIO.tela);
  if (tutor) return <Tutor input={input} mistakes={mistakes} onExit={() => setTutor(false)} />;

  return (
    <div class="stack rv">
      <h1 class="screen-title">Análise</h1>
      <div class="row">
        <span class="chip">{resultText(input.result, input.casual, student)}</span>
        <span class="chip">{input.opponent}</span>
        <span class="chip">{lances.length} lances</span>
      </div>

      <div class="acc">
        {(['w', 'b'] as const).map((c) => (
          <Card key={c} tone={c === student ? 'accent' : 'default'}>
            <div class="acc__lbl">{c === 'w' ? 'Brancas' : 'Pretas'}{you(c)}</div>
            <div class="acc__val" aria-label={`Precisão ${pct(resumo.precisao[c])}`}>{pct(resumo.precisao[c])}</div>
            <div class="acc__sub">precisão</div>
          </Card>
        ))}
      </div>

      <section aria-labelledby="cnt-h" class="stack">
        <h2 id="cnt-h" class="sec-title">Lances por tipo</h2>
        <table class="cnt">
          <thead><tr><th scope="col">Tipo</th><th scope="col">Brancas{you('w')}</th><th scope="col">Pretas{you('b')}</th></tr></thead>
          <tbody>
            {MOVE_CLASS_ORDER.map((k) => (
              <tr key={k}>
                <th scope="row"><MoveBadge kind={k} /></th>
                <td>{resumo.contagem.w[k]}</td>
                <td>{resumo.contagem.b[k]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="adv-h" class="stack">
        <h2 id="adv-h" class="sec-title">Quem estava melhor</h2>
        <AdvantageChart curve={resumo.curvaVantagem} selected={sel + 1} onSelect={(i) => setSel(Math.max(0, i - 1))} student={student} />
      </section>

      <KeyMoments moments={resumo.momentosChave} />

      <section aria-labelledby="mv-h" class="stack">
        <h2 id="mv-h" class="sec-title">Lance a lance</h2>
        {m && (
          <>
            <Board fen={view?.fen ?? m.fenBefore} orientation={orientation} arrows={view ? view.arrows : arrows} lastMove={view?.last ?? lastMv} label={view ? 'Variante do professor' : `Posição antes do lance ${pairLabel(m.ply)} ${sanPt(m.san)}`} sobre={!view && showRibbon ? <MoveRibbon moves={lances} selected={sel} onSelect={setSel} /> : undefined} />
            <MoveDetail m={m} student={student} casual={input.casual} />
            <ExplainPanel key={m.ply} m={m} onView={setView} />
            <div class="row rv__nav">
              <Button variant="secondary" onClick={() => setSel((s) => Math.max(0, s - 1))} disabled={sel === 0} aria-label="Lance anterior">‹ Anterior</Button>
              <span class="muted" aria-live="polite">{sel + 1} / {lances.length}</span>
              <Button variant="secondary" onClick={() => setSel((s) => Math.min(lances.length - 1, s + 1))} disabled={sel >= lances.length - 1} aria-label="Próximo lance">Próximo ›</Button>
            </div>
          </>
        )}
        <ol class="mlist" aria-label="Lista de lances">
          {lances.map((l, i) => (
            <li key={l.ply}>
              {l.ply % 2 === 1 && <span class="mlist__n">{(l.ply + 1) / 2}.</span>}
              <button
                type="button"
                class="mlist__mv"
                aria-pressed={i === sel}
                aria-current={i === sel ? 'true' : undefined}
                onClick={() => setSel(i)}
                style={{ '--mv': MOVE_CLASS[l.classificacao].color }}
              >
                <span class="mlist__san">{sanTela(l.san, lerTela().figuras)}</span>
                <MoveBadge kind={l.classificacao} compact />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div class="stack">
        {!lerTela().comentario ? null : mistakes.length > 0 ? (
          <Button size="lg" full onClick={() => setTutor(true)}>Revisar meus erros com o professor ({mistakes.length})</Button>
        ) : (
          <CoachBubble mood="feliz" text="Você não cometeu nenhum erro nesta partida. Parabéns!" />
        )}
        {savedCount > 0 && <p class="muted">{savedCount} {savedCount === 1 ? 'erro foi salvo' : 'erros foram salvos'} para treinar depois.</p>}
        <Button variant="secondary" full href="#/play">Jogar outra partida</Button>
      </div>
    </div>
  );
}

function MoveDetail({ m, student, casual }: { m: MoveReview; student: 'w' | 'b'; casual?: boolean }) {
  const who = casual ? (m.cor === 'w' ? 'Brancas jogaram' : 'Pretas jogaram') : m.cor === student ? 'Você jogou' : 'Adversário jogou';
  const best = m.bestMoveSan && m.bestMoveUci !== m.uci ? sanPt(m.bestMoveSan) : null;
  return (
    <div class="mdetail" aria-live="polite">
      <div class="row">
        <strong>{who} {pairLabel(m.ply)} {sanPt(m.san)}</strong>
        <MoveBadge kind={m.classificacao} />
      </div>
      {m.livro && <p class="muted"><Icone de="book" size={16} class="ico-inline" /> Lance de livro: teoria de abertura conhecida. Não existe só 1.e4: d4, c4, Cf3 e outras também são ótimas.</p>}
      {m.livro ? null : best ? (
        <p class="muted">O melhor era <strong>{best}</strong> (seta verde). A seta {m.classificacao === 'imprecisao' ? 'amarela' : m.classificacao === 'bom' || m.classificacao === 'otimo' || m.classificacao === 'brilhante' ? 'azul' : 'vermelha'} é o lance jogado.</p>
      ) : (
        <p class="muted">Foi o lance preferido do motor.</p>
      )}
    </div>
  );
}

function AdvantageChart({ curve, selected, onSelect, student }: { curve: number[]; selected: number; onSelect: (i: number) => void; student: 'w' | 'b' }) {
  const W = 320, H = 90;
  const { line, area, marker } = curvePoints(curve, W, H);
  const mk = marker(Math.min(curve.length - 1, selected));
  const last = curve[curve.length - 1] ?? 50;
  const mine = student === 'w' ? last : 100 - last;
  const desc = `Curva de vantagem. No fim, ${mine >= 60 ? 'você estava melhor' : mine <= 40 ? 'o adversário estava melhor' : 'a posição estava equilibrada'}.`;
  return (
    <div class="adv">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        class="adv__svg"
        role="img"
        aria-label={desc}
        preserveAspectRatio="none"
        onClick={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          onSelect(curveIndexAt(((e.clientX - r.left) / r.width) * W, W, curve.length));
        }}
      >
        <rect x="0" y="0" width={W} height={H} fill="#24262c" />
        <polygon points={area} fill="#f2f2f2" opacity="0.9" />
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#3a4050" stroke-width="1" stroke-dasharray="4 4" />
        <polyline points={line} fill="none" stroke="#5fcf73" stroke-width="2" vector-effect="non-scaling-stroke" />
        <line x1={mk.x} x2={mk.x} y1="0" y2={H} stroke="#8ec5ff" stroke-width="2" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="adv__legend"><span>Brancas melhor ↑</span><span>↓ Pretas melhor</span></div>
    </div>
  );
}

function Tutor({ input, mistakes, onExit }: { input: ReviewInput; mistakes: MoveReview[]; onExit: () => void }) {
  const [i, setI] = useState(0);
  const m = mistakes[i];
  if (!m) {
    return (
      <div class="stack">
        <h1 class="screen-title">Revisão com o professor</h1>
        <EmptyState title="Revisão concluída" text="Os erros de hoje viram treino. Quanto mais você revisa, menos repete." mood="feliz" action={<Button onClick={onExit}>Voltar à análise</Button>} />
      </div>
    );
  }
  return <TutorItem key={i} input={input} m={m} index={i} total={mistakes.length} onNext={() => setI(i + 1)} onExit={onExit} />;
}

function TutorItem({ input, m, index: i, total, onNext, onExit }: { input: ReviewInput; m: MoveReview; index: number; total: number; onNext: () => void; onExit: () => void }) {
  const dialog = useRef<CoachDialog>(null as unknown as CoachDialog);
  const [msg, setMsg] = useState<CoachMessage | null>(() => {
    dialog.current = new CoachDialog(i + 1);
    return dialog.current.start(m);
  });
  const [etapa, setEtapa] = useState<string>(() => dialog.current.estado);

  const [extra, setExtra] = useState<string | null>(null);
  function apply(next: CoachMessage) {
    setMsg(next);
    setEtapa(dialog.current.estado);
    if (dialog.current.estado === 'revelado' && input.gameRef) void onlineComment(input, m).then((t) => t && setExtra(t));
  }

  const revealed = etapa === 'revelado' || etapa === 'fim';
  const arrows = useMemo(() => {
    const a = coachArrows(msg?.setas);
    return a.length || !revealed ? a : moveArrows(m);
  }, [msg, revealed, m]);
  const [citadas, setCitadas] = useState<string[]>([]);
  const highlights = useMemo(() => coachHighlights([...new Set([...(msg?.destaque ?? []), ...citadas])] as Square[]), [msg, citadas]);
  const last = i === total - 1;

  return (
    <div class="stack rv">
      <div class="row rv__head">
        <h1 class="screen-title rv__title">Seus erros</h1>
        <span class="chip">{i + 1} de {total}</span>
      </div>
      <div class="row">
        <MoveBadge kind={m.classificacao} />
        <span class="muted">Você jogou {pairLabel(m.ply)} {sanPt(m.san)}</span>
      </div>
      <Board fen={m.fenBefore} orientation={input.student === 'w' ? 'white' : 'black'} arrows={arrows} highlights={highlights} label={`Posição antes do seu lance ${sanPt(m.san)}`} />
      <CoachBubble
        text={msg ? (extra ? `${msg.fala} ${extra}` : msg.fala) : undefined}
        mood={revealed ? (msg?.acertou === false ? 'alerta' : 'feliz') : 'pensando'}
        thinking={!msg}
        tipo={msg?.tipo}
        checagem={revealed ? msg?.checagem : undefined}
        onDestacar={setCitadas}
        options={!revealed ? msg?.opcoes?.map((o) => ({ id: o.id, label: o.texto })) : undefined}
        onPick={(id) => apply(dialog.current!.answer(id))}
      />
      <div class="play__controls tutor__controls">
        {!revealed && (
          <>
            {etapa === 'pergunta' && <Button variant="secondary" onClick={() => apply(dialog.current!.next())}>Dica</Button>}
            <Button variant="secondary" onClick={() => { const d = dialog.current!; apply(d.estado === 'pergunta' ? (d.next(), d.next()) : d.next()); }}>Mostrar resposta</Button>
          </>
        )}
        {revealed && <Button onClick={onNext}>{last ? 'Concluir' : 'Próximo erro'}</Button>}
        <Button variant="ghost" onClick={onExit}>Sair</Button>
      </div>
    </div>
  );
}

/** Guarda a precisão do aluno no resumo da partida salva (usada no Perfil e nas conquistas). Não mexe no rating. */
async function saveAccuracy(id: string, accuracy: number): Promise<void> {
  try {
    if (!Number.isFinite(accuracy)) return;
    const progress = getProgress();
    const g = (await progress.listGames()).find((x) => x.id === id);
    if (g && g.accuracy !== accuracy) await progress.saveGameSummary({ ...g, accuracy });
  } catch { /* sem banco: segue sem guardar */ }
}
