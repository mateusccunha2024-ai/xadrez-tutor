import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, Card, CoachBubble, TextMoves, Icone } from '../../ui';
import { getEngine } from '../../services';
import { DRILLS, GOAL_TEXT, judge, loadFinais, saveStars, starsFor, type Drill, type PromoMark, type Verdict } from './finais';
import { kv, legalDests, UCI_RE } from './logic';
import './finais.css';
import { PRIO, useVoltar } from '../../platform/voltar';

const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${n} de 3 estrelas`}>{[1, 2, 3].map((i) => <span key={i} class={i <= n ? 'stars__on' : 'stars__off'} aria-hidden="true"><Icone de="star-fill" size={18} /></span>)}</span>
);

export default function FinaisTab() {
  const [open, setOpen] = useState<Drill | null>(null);
  const [prog, setProg] = useState(() => loadFinais(kv()));
  useVoltar(open && (() => { setOpen(null); setProg(loadFinais(kv())); }), PRIO.tela);
  if (open) return <DrillView key={open.id} drill={open} onExit={() => { setOpen(null); setProg(loadFinais(kv())); }} />;
  const total = Object.values(prog).reduce((a, b) => a + b, 0);
  return (
    <>
      <div class="stats"><span>Estrelas: <strong>{total}</strong> de {DRILLS.length * 3}</span></div>
      <ul class="lesson-list" aria-label="Treinos de finais">
        {DRILLS.map((d) => (
          <li key={d.id}>
            <button type="button" class="lesson-row" onClick={() => setOpen(d)}>
              <span class="finais__title">{d.title}</span>
              <Stars n={prog[d.id] ?? 0} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function DrillView({ drill, onExit }: { drill: Drill; onExit: () => void }) {
  const game = useRef(new Chess(drill.fen));
  const run = useRef({ moves: 0, promo: null as PromoMark | null, gen: 0, over: false });
  const [fen, setFen] = useState(drill.fen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [thinking, setThinking] = useState(false);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<{ v: Verdict; n: number } | null>(null);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  const me = drill.side === 'w' ? 'white' : 'black';

  useEffect(() => () => { alive.current = false; }, []);

  function finish(v: Verdict) {
    if (v === 'playing') return false;
    run.current.over = true;
    const n = starsFor(v, run.current.moves, drill);
    if (n) saveStars(kv(), drill.id, n);
    setResult({ v, n });
    return true;
  }

  async function engineTurn(gen: number) {
    const g = game.current;
    if (run.current.over || g.turn() === drill.side) return;
    setThinking(true); setErr('');
    try {
      const eng = await getEngine();
      const r = await eng.analyze(g.fen(), { depth: 14, movetimeMs: 600, skill: 20 });
      if (!alive.current || gen !== run.current.gen) return;
      const uci = r.bestMove;
      if (!uci || !UCI_RE.test(uci)) { setErr('O motor não achou um lance. Reinicie o treino.'); return; }
      const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      setFen(g.fen()); setLast([m.from, m.to]);
      finish(judge(g, drill, run.current.moves, run.current.promo));
    } catch {
      if (alive.current && gen === run.current.gen) setErr('O motor não respondeu. Reinicie o treino.');
    } finally {
      if (alive.current && gen === run.current.gen) setThinking(false);
    }
  }

  useEffect(() => { void engineTurn(run.current.gen); }, []);

  function play(from: string, to: string, promo?: string) {
    const g = game.current;
    if (run.current.over || thinking || g.turn() !== drill.side) return;
    let m;
    try { m = g.move({ from, to, promotion: promo }); } catch { setFen(g.fen()); return; }
    run.current.moves += 1;
    if (m.promotion) run.current.promo = { square: m.to, type: m.promotion };
    setMoves(run.current.moves); setFen(g.fen()); setLast([m.from, m.to]);
    if (!finish(judge(g, drill, run.current.moves, run.current.promo))) void engineTurn(run.current.gen);
  }

  function restart() {
    run.current = { moves: 0, promo: null, gen: run.current.gen + 1, over: false };
    game.current = new Chess(drill.fen);
    setFen(drill.fen); setLast(undefined); setMoves(0); setResult(null); setErr(''); setThinking(false);
    void engineTurn(run.current.gen);
  }

  const myTurn = !result && !thinking && game.current.turn() === drill.side;
  const dests = useMemo(() => (myTurn ? legalDests(fen) : new Map<string, string[]>()), [fen, myTurn]);
  const sideName = drill.side === 'w' ? 'brancas' : 'pretas';
  const text = result
    ? result.v === 'success'
      ? `Muito bem! ${result.n === 3 ? 'Três estrelas: dentro do ideal.' : result.n === 2 ? 'Dá para fazer mais rápido: tente de novo para 3 estrelas.' : 'Conseguiu, mas dá para ser mais direto.'}`
      : 'Não deu desta vez. Leia a dica e tente de novo.'
    : `Você joga de ${sideName}. ${GOAL_TEXT[drill.goal]} (ideal: ${drill.ideal} ${drill.ideal === 1 ? 'lance' : 'lances'}). ${drill.tip}`;
  return (
    <>
      <div class="stats"><strong>{drill.title}</strong><span>Lances: {moves}</span></div>
      <Board fen={fen} orientation={me} lastMove={last} check={game.current.inCheck()} movable={myTurn ? me : undefined} dests={dests} onMove={play} />
      <CoachBubble text={text} mood={result ? (result.v === 'success' ? 'feliz' : 'neutro') : 'neutro'} thinking={thinking} />
      {err && <p class="muted" role="alert">{err}</p>}
      {result && <Card><div class="finais__result"><Stars n={result.n} /></div></Card>}
      {!result && <TextMoves fen={fen} enabled={myTurn} onMove={play} />}
      <div class="actions">
        <Button variant="secondary" onClick={restart}>Reiniciar</Button>
        <Button variant="ghost" onClick={onExit}>Voltar à lista</Button>
      </div>
    </>
  );
}
