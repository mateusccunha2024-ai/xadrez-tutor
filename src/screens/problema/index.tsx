// Problema do dia: o mesmo puzzle para todo mundo no dia; quem resolve mais rápido fica no topo.
// Público com menores: nenhum relógio correndo na tela. O tempo só aparece depois que acerta.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Board, Button, Card, dispararConfete, Skeleton, TextMoves } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { temConta } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';
import { checkMove, normalizePuzzle, themeName, type Puzzle } from '../../content/puzzles';
import { diaDoProblema, GOLD_PROBLEMA, problemaApi, problemaDoDia, textoPosicao, textoTempo, type VisaoProblema } from '../../online/problema';
import { somCompra, somMoedas } from '../../platform/sound';
import { applyUciFen, legalDests, toUci } from '../train/logic';
import './problema.css';

type Fase = 'carregando' | 'pronto' | 'intro' | 'jogando' | 'espera' | 'enviando' | 'feito';
interface Resultado { ms: number | null; gold: number; jaFeito: boolean; aviso?: string }

function Ranking({ v }: { v: VisaoProblema }) {
  if (v.total === 0) return <p class="muted">Ninguém resolveu ainda hoje. Seja o primeiro!</p>;
  const euNoTop = v.top.some((l) => l.eu);
  return (
    <>
      <ol class="pd-rank">
        {v.top.map((l) => (
          <li key={`${l.pos}-${l.apelido}`} class={`pd-rank__linha${l.eu ? ' pd-rank__linha--eu' : ''}${l.pos <= 3 ? ` pd-rank__linha--p${l.pos}` : ''}`}>
            <span class="pd-rank__pos">{l.pos}º</span>
            <span class="pd-rank__nome">{l.apelido}{l.eu && <small> (você)</small>}</span>
            <span class="pd-rank__tempo">{textoTempo(l.ms)}</span>
          </li>
        ))}
      </ol>
      {!euNoTop && v.eu.pos !== null && v.eu.ms !== null && (
        <p class="pd-rank__voce">Você: {v.eu.pos}º lugar, em {textoTempo(v.eu.ms)}.</p>
      )}
      <p class="muted pd-rank__total">{v.total === 1 ? '1 pessoa resolveu hoje.' : `${v.total} pessoas resolveram hoje.`}</p>
    </>
  );
}

export default function ProblemaDoDia() {
  const dia = useMemo(() => diaDoProblema(), []);
  const prob = useMemo(() => problemaDoDia(dia), [dia]);
  const puzzle = useMemo<Puzzle | null>(() => normalizePuzzle({ id: prob.id, fen: prob.fen, moves: prob.lances.join(' '), rating: prob.nivel, themes: prob.tema }), [prob]);
  const token = temConta() ? lerConta()?.token ?? null : null;

  const [fase, setFase] = useState<Fase>('carregando');
  const [visao, setVisao] = useState<VisaoProblema | null>(null);
  const [semRanking, setSemRanking] = useState(!token);
  const [fen, setFen] = useState(puzzle?.preFen ?? '');
  const [last, setLast] = useState<[string, string] | undefined>();
  const [msg, setMsg] = useState('');
  const [tick, setTick] = useState(0);
  const [res, setRes] = useState<Resultado | null>(null);
  const run = useRef({ step: 0, jogadas: [] as string[], t0: 0 });
  const timers = useRef<number[]>([]);
  const cardRes = useRef<HTMLDivElement>(null);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!token) { setFase('pronto'); return; }
      try {
        const v = await problemaApi.ver(token);
        if (!vivo) return;
        setVisao(v);
        if (v.eu.ms !== null && puzzle) {
          setFen(fimDoProblema(puzzle));
          setRes({ ms: v.eu.ms, gold: 0, jaFeito: true });
          setFase('feito');
          return;
        }
      } catch {
        if (vivo) setSemRanking(true);
      }
      if (vivo) setFase('pronto');
    })();
    return () => { vivo = false; };
  }, []);

  const comecar = async () => {
    if (!puzzle) return;
    setFase('intro');
    if (token && !semRanking) {
      try { await problemaApi.comecar(token); } catch { setSemRanking(true); }
    }
    run.current = { step: 0, jogadas: [], t0: Date.now() };
    setFen(puzzle.preFen); setLast(undefined); setMsg('');
    later(() => {
      setFen(puzzle.fen); setLast([puzzle.opponentMove.slice(0, 2), puzzle.opponentMove.slice(2, 4)]);
      setFase('jogando'); setTick((t) => t + 1);
    }, 450);
  };

  const terminar = async () => {
    setFase('enviando');
    let r: Resultado = { ms: Date.now() - run.current.t0, gold: 0, jaFeito: false };
    if (token && !semRanking) {
      try {
        const t = await problemaApi.terminar(token, dia, run.current.jogadas);
        setVisao(t.visao);
        r = { ms: t.ms, gold: t.gold, jaFeito: !t.novo };
        if (t.gold > 0) { somMoedas(4); void atualizarCarteira(); }
      } catch (e) {
        r = { ...r, aviso: e instanceof ApiError ? e.message : 'Sem conexão: este tempo não entrou no ranking.' };
      }
    }
    setRes(r);
    setFase('feito');
    somCompra();
    later(() => dispararConfete({ origem: cardRes.current ?? undefined, quantidade: 22 }), 60);
  };

  const onMove = (from: string, to: string, promo?: string) => {
    if (!puzzle || fase !== 'jogando') return;
    const uci = toUci(from, to, promo);
    const c = checkMove(puzzle, run.current.step, uci);
    if (!c.correct) {
      setMsg('Não é esse. Tente outro lance.');
      setTick((t) => t + 1); // a peça volta para a casa
      return;
    }
    setMsg('');
    run.current.jogadas.push(uci);
    const depois = applyUciFen(fen, uci) ?? fen;
    setFen(depois); setLast([from, to]);
    if (c.finished) { void terminar(); return; }
    setFase('espera');
    const resp = c.reply!;
    later(() => {
      const f2 = applyUciFen(depois, resp);
      if (f2) { setFen(f2); setLast([resp.slice(0, 2), resp.slice(2, 4)]); }
      run.current.step += 2;
      setFase('jogando'); setTick((t) => t + 1);
    }, 350);
  };

  const dests = useMemo(() => (fase === 'jogando' ? legalDests(fen) : new Map<string, string[]>()), [fen, fase, tick]);

  if (!puzzle) return <div class="stack"><h1 class="screen-title">Problema do dia</h1><Card><p>Não deu para montar o problema de hoje.</p></Card></div>;
  if (fase === 'carregando') return <div class="stack"><h1 class="screen-title">Problema do dia</h1><Skeleton height="320px" label="Carregando o problema do dia" /></div>;

  const cor = puzzle.color === 'white' ? 'Brancas' : 'Pretas';
  const tema = puzzle.themes[0] ? themeName(puzzle.themes[0]) : '';
  const lancesTxt = Math.floor(prob.lances.length / 2) === 2 ? '2 lances' : '3 lances';

  return (
    <div class="stack pd">
      <h1 class="screen-title">Problema do dia</h1>
      <p class="muted pd-sub">{cor} jogam e resolvem em {lancesTxt}{tema ? ` · ${tema}` : ''}. Nível {puzzle.rating}.</p>

      {fase === 'pronto' && (
        <Card>
          <p>Um problema por dia, o mesmo para todo mundo. Quem acertar mais rápido fica no topo do ranking de hoje.</p>
          <p class="muted">O tempo começa quando você tocar em Começar e para quando acertar. Errar não tira você do ranking: só custa tempo. Na primeira vez que acertar, ganha {GOLD_PROBLEMA} Gold.</p>
          {semRanking && <p class="muted">{token ? 'O ranking não respondeu agora. Dá para resolver, mas o tempo não vai entrar no ranking.' : 'Sem conta online, dá para resolver, mas o tempo não entra no ranking.'}</p>}
          <Button full onClick={() => void comecar()}>Começar</Button>
        </Card>
      )}

      {fase !== 'pronto' && (
        <div class={`pd-tab${fase === 'feito' ? ' pd-tab--feito' : ''}`}>
          <Board fen={fen} orientation={puzzle.color} lastMove={last} movable={fase === 'jogando' ? puzzle.color : undefined} dests={dests} onMove={onMove} label="Tabuleiro do problema do dia" />
          <TextMoves fen={fen} enabled={fase === 'jogando'} onMove={onMove} />
        </div>
      )}
      {(fase === 'jogando' || fase === 'espera') && <p class={`pd-msg${msg ? ' pd-msg--erro' : ''}`} role="status">{msg || `${cor} jogam. Ache o melhor lance.`}</p>}
      {fase === 'enviando' && <p class="pd-msg" role="status">Acertou! Conferindo o seu tempo…</p>}

      {fase === 'feito' && res && (
        <div ref={cardRes} class="card pd-res" role="status">
          <p class="pd-res__titulo">{res.jaFeito ? 'Você já resolveu o de hoje' : 'Resolvido!'}</p>
          {res.ms !== null && <p class="pd-res__tempo">{textoTempo(res.ms)}</p>}
          {visao && visao.eu.pos !== null && !semRanking && <p class="pd-res__pos">{textoPosicao(visao.eu.pos, visao.total)}</p>}
          {res.gold > 0 && <p class="pd-res__gold">+{res.gold} Gold</p>}
          {res.aviso && <p class="muted">{res.aviso}</p>}
          <p class="muted">Amanhã tem outro problema.</p>
        </div>
      )}

      {visao && !semRanking && (
        <Card title="Mais rápidos de hoje">
          <Ranking v={visao} />
        </Card>
      )}
      {!token && (
        <Card>
          <p>Crie uma conta online para aparecer no ranking do problema do dia.</p>
          <Button href="#/online" variant="secondary">Ir para Jogar online</Button>
        </Card>
      )}
    </div>
  );
}

/** Posição depois da solução inteira (para mostrar quando já resolveu). */
function fimDoProblema(p: Puzzle): string {
  let f = p.fen;
  for (const m of p.moves) f = applyUciFen(f, m) ?? f;
  return f;
}
