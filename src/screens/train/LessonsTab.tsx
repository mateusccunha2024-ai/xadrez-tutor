import { PRIO, useVoltar } from '../../platform/voltar';
import { marcarAula } from '../../progress/aulaHoje';
import { faixaAtual, registrarTema } from '../../progress/caminho';
import { loadMetodo } from './escolaMetodoDados';
import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, TextMoves, Button, Card, CoachBubble, ProgressRing, Icone } from '../../ui';
import type { Expression } from '../../ui';
import { TRAIL, nivelDoModulo, posicaoNoCaminho, checkExercise, getModuleOf, nextLesson, type Lesson } from '../../content/lessons';
import { getProgress } from '../../services';
import { speak, stopSpeaking } from '../../platform/voice';
import { applyUciFen, kv, legalDests, loadLessonsDone, markLessonDone, minutesSince, moduleProgress, toUci, turnColor } from './logic';

export default function LessonsTab({ lessonId }: { lessonId?: string } = {}) {
  const [done, setDone] = useState<string[]>(() => loadLessonsDone(kv()));
  const [open, setOpen] = useState<Lesson | null>(() => (lessonId ? TRAIL.flatMap((m) => m.lessons).find((l) => l.id === lessonId) ?? null : null));

  useVoltar(open && (() => setOpen(null)), PRIO.tela);

  if (open) {
    return (
      <LessonView
        key={open.id}
        lesson={open}
        onExit={() => setOpen(null)}
        onFinish={(id) => { marcarAula('licao'); setDone(markLessonDone(kv(), id)); const m = getModuleOf(id); if (m) registrarTema(kv(), m.id, Date.now()); }}
        onNext={(l) => setOpen(l)}
      />
    );
  }

  const nextId = TRAIL.flatMap((m) => m.lessons).find((l) => !done.includes(l.id))?.id;
  const total = TRAIL.reduce((n, m) => n + m.lessons.length, 0);
  return (
    <>
      <div class="stats"><span>Concluídas: <strong>{done.length}</strong> de {total} lições</span></div>
      <CaminhoAtual done={done} />
      {TRAIL.map((m, i) => {
        const pct = moduleProgress(m.lessons.map((l) => l.id), done);
        const nivel = nivelDoModulo(m.id);
        const novoNivel = i === 0 || nivelDoModulo(TRAIL[i - 1].id) !== nivel;
        return (
          <Fragment key={m.id}>
          {novoNivel && <h2 class={`nivel-titulo nivel-titulo--${i === 0 ? 1 : nivel === 'Avançado' ? 3 : 2}`}>{nivel}</h2>}
          <Card>
            <div class="module">
              <ProgressRing value={pct} size={64} stroke={7} label={`Progresso do módulo ${i + 1}`} />
              <div class="module__info">
                <div class="module__sub">Módulo {i + 1}</div>
                <div class="module__title">{m.title}</div>
                <div class="module__sub">{m.lessons.filter((l) => done.includes(l.id)).length}/{m.lessons.length} lições</div>
              </div>
            </div>
            <ul class="lesson-list">
              {m.lessons.map((l) => {
                const d = done.includes(l.id);
                return (
                  <li key={l.id}>
                    <button type="button" class={`lesson-row${d ? ' lesson-row--done' : ''}${l.id === nextId ? ' lesson-row--next' : ''}`} onClick={() => setOpen(l)}>
                      <span class="lesson-row__mark" aria-hidden="true">{d ? <Icone de="check" size={16} /> : ''}</span>
                      <span>{l.title}</span>
                      <span class="sr-only">{d ? ' (concluída)' : l.id === nextId ? ' (próxima)' : ''}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
          </Fragment>
        );
      })}
    </>
  );
}

/** Nível atual no caminho e quanto falta para o próximo. */
function CaminhoAtual({ done }: { done: string[] }) {
  const p = posicaoNoCaminho(done);
  const f = faixaAtual(loadMetodo(kv()));
  if (!p) return <p class="caminho-atual">Você concluiu o caminho inteiro, do Iniciante ao Avançado. Parabéns!</p>;
  return (
    <p class="caminho-atual">
      Sua faixa: <span class="faixa-pill" style={{ '--faixa': f.cor }} aria-hidden="true" /> <strong>{f.nome}</strong>. Nesta trilha: <strong>{p.nivel}</strong>.{' '}
      {p.proximo ? <>Faltam {p.faltam} {p.faltam === 1 ? 'lição' : 'lições'} para o nível {p.proximo}.</> : <>Faltam {p.faltam} {p.faltam === 1 ? 'lição' : 'lições'} para concluir o caminho.</>}
    </p>
  );
}

interface ViewProps { lesson: Lesson; onExit: () => void; onFinish: (id: string) => void; onNext: (l: Lesson) => void }

function LessonView({ lesson, onExit, onFinish, onNext }: ViewProps) {
  // etapa -1 = texto; 0..n-1 = exercícios; n = concluída
  const [stage, setStage] = useState(-1);
  const n = lesson.exercises.length;
  const ex = stage >= 0 && stage < n ? lesson.exercises[stage] : null;
  const [fen, setFen] = useState('');
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState<{ text: string; mood: Expression }>({ text: '', mood: 'neutro' });
  const start = useRef(Date.now());
  // Aula narrada: parágrafo i é lido com a posição/lance do exercício i (se houver) animado no tabuleiro.
  const [narr, setNarr] = useState<{ fen: string; arrow?: [string, string]; last?: [string, string] } | null>(null);
  const [listening, setListening] = useState(false);
  const narrId = useRef(0);
  const narrTimers = useRef<number[]>([]);

  function stopNarration() {
    narrId.current += 1;
    narrTimers.current.forEach(clearTimeout); narrTimers.current = [];
    stopSpeaking(); setListening(false); setNarr(null);
  }
  useEffect(() => stopNarration, []);

  function listen() {
    if (listening) { stopNarration(); return; }
    const id = ++narrId.current;
    setListening(true);
    const at = (fn: () => void, ms: number) => { narrTimers.current.push(window.setTimeout(() => { if (narrId.current === id) fn(); }, ms)); };
    const playPara = (i: number) => {
      if (narrId.current !== id) return;
      if (i >= lesson.paragraphs.length) { stopNarration(); return; }
      const demo = lesson.exercises[i];
      const move = demo?.expected[0];
      if (demo && move) {
        const mv: [string, string] = [move.slice(0, 2), move.slice(2, 4)];
        setNarr({ fen: demo.fen, arrow: mv });
        at(() => { const f = applyUciFen(demo.fen, move); if (f) setNarr({ fen: f, last: mv }); }, 2500);
      } else setNarr(null);
      let advanced = false;
      const adv = () => { if (advanced || narrId.current !== id) return; advanced = true; at(() => playPara(i + 1), 500); };
      void speak(lesson.paragraphs[i], { force: true, onEnd: adv }).then((ok) => { if (!ok) at(adv, 3000 + lesson.paragraphs[i].length * 45); });
    };
    playPara(0);
  }

  function goto(i: number) {
    stopNarration();
    setStage(i); setSolved(false); setHint(false);
    if (i >= 0 && i < n) {
      setFen(lesson.exercises[i].fen);
      setMsg({ text: lesson.exercises[i].prompt, mood: 'neutro' });
    }
    if (i === n) {
      onFinish(lesson.id);
      void getProgress().registerActivity(new Date(), minutesSince(start.current), n).catch(() => {});
    }
  }

  function onMove(from: string, to: string, promo?: string) {
    if (!ex || solved) return;
    const uci = toUci(from, to, promo);
    if (checkExercise(ex, uci)) {
      setFen(applyUciFen(ex.fen, uci) ?? ex.fen);
      setSolved(true); setHint(false);
      setMsg({ text: ex.success, mood: 'feliz' });
    } else {
      setMsg({ text: ex.failure, mood: 'alerta' });
      setTick((t) => t + 1);
    }
  }

  const dests = useMemo(() => (ex && !solved ? legalDests(fen) : new Map<string, string[]>()), [fen, solved, ex, tick]);
  const mod = getModuleOf(lesson.id);
  const upcoming = nextLesson(lesson.id);

  if (stage === -1) {
    return (
      <>
        <div class="actions"><Button variant="ghost" onClick={() => { stopNarration(); onExit(); }}>← Lições</Button></div>
        <Card title={mod?.title}>
          <h2 class="module__title">{lesson.title}</h2>
          <div class="paras" style={{ marginTop: 'var(--s-3)' }}>
            {lesson.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </Card>
        {narr && <Board fen={narr.fen} lastMove={narr.last} arrows={narr.arrow ? [{ from: narr.arrow[0], to: narr.arrow[1], tone: 'green' as const }] : undefined} label="Exemplo da aula" />}
        <Button full variant="secondary" onClick={listen} aria-pressed={listening}>{listening ? 'Parar a aula' : 'Ouvir a aula'}</Button>
        <Button full onClick={() => goto(0)}>Praticar ({n} exercícios)</Button>
      </>
    );
  }

  if (!ex) {
    return (
      <>
        <CoachBubble text={`Lição "${lesson.title}" concluída! Muito bem!`} mood="feliz" />
        <div class="actions">
          <Button variant="secondary" onClick={onExit}>Voltar à trilha</Button>
          {upcoming && <Button onClick={() => { start.current = Date.now(); onNext(upcoming); }}>Próxima lição</Button>}
        </div>
      </>
    );
  }

  const turn = turnColor(ex.fen);
  const highlights = hint && !solved ? [{ square: ex.expected[0].slice(0, 2), tone: 'yellow' as const }] : undefined;
  return (
    <>
      <div class="stats">
        <Button variant="ghost" size="sm" onClick={onExit}>← Sair</Button>
        <span class="step">Exercício {stage + 1} de {n}</span>
      </div>
      <Board fen={fen} orientation={turn} movable={solved ? undefined : turn} dests={dests} onMove={onMove} highlights={highlights} label="Exercício da lição" />
      <TextMoves fen={fen} enabled={!solved} onMove={onMove} />
      <CoachBubble text={msg.text} mood={msg.mood} />
      {solved ? (
        <Button full onClick={() => goto(stage + 1)}>{stage + 1 < n ? 'Próximo exercício' : 'Concluir lição'}</Button>
      ) : (
        <Button variant="secondary" full onClick={() => { setHint(true); setMsg({ text: ex.hint, mood: 'neutro' }); }}>Dica</Button>
      )}
    </>
  );
}
