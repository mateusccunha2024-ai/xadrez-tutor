import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, CoachBubble, EmptyState, Skeleton } from '../../ui';
import type { Expression } from '../../ui';
import { explainPosition, frase, sanPt } from '../../coach';
import { themeName } from '../../content/puzzles';
import { getProgress } from '../../services';
import type { TrainingItem } from '../../progress';
import { applyUciFen, kv, legalDests, minutesSince, normalizeBestMove, sanLine, toUci, turnColor } from './logic';
import { Chess } from 'chess.js';
import { registrarAcao } from '../../progress/jornadaServico';
import { gravarDominio } from '../../progress/dominio';
import { marcarAula } from '../../progress/aulaHoje';

type Phase = 'play' | 'revealed' | 'right';

export default function MistakesTab() {
  const [queue, setQueue] = useState<TrainingItem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('play');
  const [msg, setMsg] = useState<{ text: string; mood: Expression }>({ text: '', mood: 'neutro' });
  const [hint, setHint] = useState(false);
  const [fen, setFen] = useState('');
  const [tick, setTick] = useState(0);
  const [error, setError] = useState('');
  const [doneCount, setDoneCount] = useState(0);
  const run = useRef({ recorded: false, start: Date.now() });

  useEffect(() => {
    getProgress().dueTraining(20).then((items) => {
      setQueue(items);
      if (items[0]) open(items[0]);
    }).catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'));
  }, []);

  function open(item: TrainingItem) {
    run.current = { recorded: false, start: Date.now() };
    setFen(item.fen); setPhase('play'); setHint(false);
    const lado = turnColor(item.fen) === 'white' ? 'brancas' : 'pretas';
    setMsg({ text: `Aqui você errou antes. Jogam as ${lado}: ache o melhor lance.`, mood: 'neutro' });
  }

  const item = queue?.[idx];
  const best = useMemo(() => (item ? normalizeBestMove(item.fen, item.bestMove) : null), [item]);

  async function record(correct: boolean) {
    if (!item || run.current.recorded) return;
    run.current.recorded = true;
    // Vingança: acertar um erro antigo vale XP em dobro (aprendizado real recompensado).
    registrarAcao('revisao', correct);
    if (correct) registrarAcao('revisao', true);
    gravarDominio(kv(), item.theme, correct);
    marcarAula('revisao');
    try {
      const p = getProgress();
      await p.recordTrainingResult(item.id, correct);
      await p.registerActivity(new Date(), minutesSince(run.current.start), 1);
    } catch { /* falha de gravação não trava o treino */ }
  }

  function onMove(from: string, to: string, promo?: string) {
    if (!item || phase !== 'play') return;
    const uci = toUci(from, to, promo);
    if (best && uci === best) {
      void record(true);
      const after = applyUciFen(item.fen, uci);
      if (after) setFen(after);
      setPhase('right');
      setMsg({ text: `Vingança! ${frase('acerto', idx)} Esse lance você já tinha errado. XP em dobro.`, mood: 'feliz' });
      return;
    }
    void record(false);
    const san = best ? sanLine(item.fen, [best], sanPt)[0] : item.bestMove;
    let extra = '';
    try { extra = explainPosition(item.fen, new Chess(item.fen).turn(), idx)[0]?.fala ?? ''; } catch { /* sem explicação */ }
    setPhase('revealed');
    setMsg({ text: `Não foi esse. O melhor era ${san}. ${extra}`.trim(), mood: 'alerta' });
    setTick((t) => t + 1);
  }

  function showHint() {
    setHint(true);
    setMsg({ text: 'Dica: mexa a peça destacada.', mood: 'neutro' });
  }

  function skip() {
    if (!item) return;
    void record(false);
    const san = best ? sanLine(item.fen, [best], sanPt)[0] : item.bestMove;
    setPhase('revealed');
    setMsg({ text: `${frase('revela', idx)} O melhor lance era ${san}.`, mood: 'neutro' });
  }

  function nextItem() {
    if (!queue) return;
    setDoneCount((n) => n + 1);
    const n = idx + 1;
    setIdx(n);
    if (queue[n]) open(queue[n]);
  }

  const dests = useMemo(() => (phase === 'play' ? legalDests(fen) : new Map<string, string[]>()), [fen, phase, tick]);

  if (error) return <EmptyState title="Não deu para carregar" text={error} mood="alerta" />;
  if (!queue) return <Skeleton height="320px" label="Carregando seus erros" />;
  if (!item) {
    return doneCount > 0 ? (
      <EmptyState title="Revisão concluída!" text={`Você revisou ${doneCount} ${doneCount === 1 ? 'posição' : 'posições'}. Os erros voltam a aparecer em alguns dias.`} mood="feliz" />
    ) : (
      <EmptyState title="Nada para revisar hoje" text="Quando você errar em jogos e puzzles, as posições aparecem aqui para treinar de novo." mood="feliz" />
    );
  }

  const turn = turnColor(item.fen);
  const arrows = phase === 'revealed' && best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'green' as const }] : undefined;
  const highlights = hint && best && phase === 'play' ? [{ square: best.slice(0, 2), tone: 'yellow' as const }] : undefined;

  return (
    <>
      <div class="stats">
        <span>Erro {idx + 1} de {queue.length}</span>
        <span>Tema: <strong>{themeName(item.theme)}</strong></span>
      </div>
      <Board fen={fen} orientation={turn} movable={phase === 'play' ? turn : undefined} dests={dests} onMove={onMove} arrows={arrows} highlights={highlights} label="Posição do erro" />
      <CoachBubble text={msg.text} mood={msg.mood} />
      {phase === 'play' ? (
        <div class="actions">
          <Button variant="secondary" onClick={showHint}>Dica</Button>
          <Button variant="ghost" onClick={skip}>Ver resposta</Button>
        </div>
      ) : (
        <Button full onClick={nextItem}>{idx + 1 < queue.length ? 'Próximo erro' : 'Concluir'}</Button>
      )}
    </>
  );
}
