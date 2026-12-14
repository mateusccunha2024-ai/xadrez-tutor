import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Button, Card, CoachBubble, Icone, TextMoves } from '../../ui';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { Confete } from './EscolaPassos';
import { getEngine } from '../../services';
import { GOAL_TEXT, judge, type PromoMark, type Verdict } from './finais';
import { FINAIS_ESCOLA, finalAtual, finalDominado, loadFinaisEsc, progressoFinais, salvarFinalEsc, verboObjetivo, VITORIAS_PARA_DOMINAR, type FinalEscola } from './escolaFinaisDados';
import { kv, legalDests, UCI_RE } from './logic';
import { tocarSom } from './escolaFx';
import { PRIO, useVoltar } from '../../platform/voltar';

/** Trilha de finais essenciais: cada final é treinado contra o motor até vencer (ou empatar) 3 vezes. */
export default function FinaisEscola() {
  const [prog, setProg] = useState(() => loadFinaisEsc(kv()));
  const [aberto, setAberto] = useState<FinalEscola | null>(null);
  useVoltar(aberto && (() => { setAberto(null); setProg(loadFinaisEsc(kv())); }), PRIO.tela);
  if (aberto) return <Treino key={aberto.id} final={aberto} onExit={() => { setAberto(null); setProg(loadFinaisEsc(kv())); }} />;
  const { dominados, total } = progressoFinais(prog);
  const atual = finalAtual(prog);
  return (
    <div class="curr">
      <div class="stats"><span>Finais dominados: <strong>{dominados}/{total}</strong></span></div>
      <p class="muted">Cada final é treinado contra o motor. Vença (ou empate, no Philidor) {VITORIAS_PARA_DOMINAR} vezes para dominar.</p>
      <ol class="mapa" aria-label="Trilha de finais">
        {FINAIS_ESCOLA.map((f, k) => {
          const n = prog[f.id] ?? 0;
          const cls = finalDominado(prog, f.id) ? 'done' : atual?.id === f.id ? 'now' : 'open';
          return (
            <li key={f.id} class={`mapa__item mapa__item--${cls}${k % 2 ? ' mapa__item--dir' : ''}`}>
              <button type="button" class="mapa__no" aria-label={`${f.title}, ${n} de ${VITORIAS_PARA_DOMINAR}${cls === 'done' ? ', dominado' : ''}`} onClick={() => setAberto(f)}>
                <span class="mapa__disc" aria-hidden="true"><Icone de={cls === 'done' ? 'check' : 'king'} /></span>
                <span class="mapa__txt">
                  <span class="mapa__n">{n}/{VITORIAS_PARA_DOMINAR} {f.goal === 'draw' ? 'empates' : 'vitórias'}{cls === 'done' ? ' · dominado' : ''}</span>
                  <span class="mapa__nome">{f.title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Treino({ final: d, onExit }: { final: FinalEscola; onExit: () => void }) {
  const game = useRef(new Chess(d.fen));
  const run = useRef({ moves: 0, promo: null as PromoMark | null, gen: 0, over: false });
  const alive = useRef(true);
  const [fen, setFen] = useState(d.fen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [pensando, setPensando] = useState(false);
  const [moves, setMoves] = useState(0);
  const [res, setRes] = useState<Verdict | null>(null);
  const [vitorias, setVitorias] = useState(() => loadFinaisEsc(kv())[d.id] ?? 0);
  const [err, setErr] = useState('');
  const me = d.side === 'w' ? 'white' : 'black';
  useEffect(() => () => { alive.current = false; }, []);

  function encerrar(v: Verdict): boolean {
    if (v === 'playing') return false;
    run.current.over = true;
    if (v === 'success') { setVitorias(salvarFinalEsc(kv(), d.id, true)[d.id] ?? 0); tocarSom('acerto'); } else tocarSom('erro');
    setRes(v);
    return true;
  }
  async function vezDoMotor(gen: number) {
    const g = game.current;
    if (run.current.over || g.turn() === d.side) return;
    setPensando(true); setErr('');
    try {
      const r = await (await getEngine()).analyze(g.fen(), { depth: 14, movetimeMs: 600, skill: 20 });
      if (!alive.current || gen !== run.current.gen) return;
      if (!r.bestMove || !UCI_RE.test(r.bestMove)) { setErr('O motor não achou um lance. Reinicie.'); return; }
      const m = g.move({ from: r.bestMove.slice(0, 2), to: r.bestMove.slice(2, 4), promotion: r.bestMove.slice(4) || undefined });
      setFen(g.fen()); setLast([m.from, m.to]);
      encerrar(judge(g, d, run.current.moves, run.current.promo));
    } catch { if (alive.current && gen === run.current.gen) setErr('O motor não respondeu. Reinicie.'); }
    finally { if (alive.current && gen === run.current.gen) setPensando(false); }
  }
  useEffect(() => { void vezDoMotor(run.current.gen); }, []);

  function jogar(from: string, to: string, promo?: string) {
    const g = game.current;
    if (run.current.over || pensando || g.turn() !== d.side) return;
    let m;
    try { m = g.move({ from, to, promotion: promo }); } catch { setFen(g.fen()); return; }
    run.current.moves += 1;
    if (m.promotion) run.current.promo = { square: m.to, type: m.promotion };
    setMoves(run.current.moves); setFen(g.fen()); setLast([m.from, m.to]);
    if (!encerrar(judge(g, d, run.current.moves, run.current.promo))) void vezDoMotor(run.current.gen);
  }
  function reiniciar() {
    run.current = { moves: 0, promo: null, gen: run.current.gen + 1, over: false };
    game.current = new Chess(d.fen);
    setFen(d.fen); setLast(undefined); setMoves(0); setRes(null); setErr(''); setPensando(false);
    void vezDoMotor(run.current.gen);
  }
  const minhaVez = !res && !pensando && game.current.turn() === d.side;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const dominado = vitorias >= VITORIAS_PARA_DOMINAR;
  const texto = res === 'success'
    ? (dominado ? 'Final dominado! Você já sabe fazer isso.' : `Muito bem! ${vitorias} de ${VITORIAS_PARA_DOMINAR}. Repita para fixar.`)
    : res === 'fail' ? 'Não deu desta vez. Releia a teoria e tente de novo.'
    : `Você joga de ${d.side === 'w' ? 'brancas' : 'pretas'}. ${GOAL_TEXT[d.goal]}. ${d.tip}`;
  return (
    <div class="curr">
      <div class="escola-lesson__head">
        <button type="button" class="escola__back" onClick={onExit}>← Finais</button>
        <div><h2 class="escola-lesson__title">{d.title}</h2><div class="module__sub">Meta: {verboObjetivo(d)} {VITORIAS_PARA_DOMINAR} vezes · {vitorias}/{VITORIAS_PARA_DOMINAR}</div></div>
      </div>
      <div class="escola-lesson__body">
        <div class="escola-lesson__board">
          <div class="stats"><span>Lances: <strong>{moves}</strong></span></div>
          <TabuleiroEscola fen={fen} orientation={me} lastMove={last} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={jogar} label={`Final: ${d.title}`} />
        </div>
        <div class="escola-lesson__side">
          <CoachBubble text={texto} thinking={pensando} mood={res === 'success' ? 'feliz' : res === 'fail' ? 'alerta' : 'neutro'} />
          <Confete ativo={dominado && res === 'success'} />
          <Card title="Teoria"><ul class="escola__ideias">{d.teoria.map((t) => <li key={t}>{t}</li>)}</ul></Card>
          {err && <p class="muted" role="alert">{err}</p>}
          {!res && <TextMoves fen={fen} enabled={minhaVez} onMove={jogar} />}
          <div class="actions">
            <Button variant={res ? 'primary' : 'secondary'} onClick={reiniciar}>{res ? 'Treinar de novo' : 'Reiniciar'}</Button>
            <Button variant="ghost" onClick={onExit}>Voltar à trilha</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
