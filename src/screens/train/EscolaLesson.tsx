import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, Card, CoachBubble, Icone } from '../../ui';
import { SpeakButton } from '../../platform/SpeakButton';
import { getEngine } from '../../services';
import { LEVELS } from '../../chess/levels';
import { NIVEL_NOME, type Licao } from '../../content/escola';
import { ehLanceDoAluno, lanceCerto, loadEscola, numeroLance, passosDaLinha, saveEscolaStars, starsForErrors } from './escola';
import { kv, legalDests, UCI_RE } from './logic';

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${n} de 3 estrelas`}>{[1, 2, 3].map((i) => <span key={i} class={i <= n ? 'stars__on' : 'stars__off'} aria-hidden="true"><Icone de="star-fill" size={18} /></span>)}</span>
);

type Step = 'aprender' | 'praticar' | 'jogar';
const STEPS: { id: Step; nome: string }[] = [{ id: 'aprender', nome: '1 · Aprender' }, { id: 'praticar', nome: '2 · Praticar' }, { id: 'jogar', nome: '3 · Jogar' }];
const START = new Chess().fen();

export default function EscolaLesson({ licao, onExit }: { licao: Licao; onExit: () => void }) {
  const passos = useMemo(() => passosDaLinha(licao), [licao]);
  const [step, setStep] = useState<Step>('aprender');
  const me = licao.lado === 'w' ? 'white' : 'black';
  const finalFen = passos[passos.length - 1].fen;
  return (
    <div class="escola-lesson">
      <div class="escola-lesson__head">
        <button type="button" class="escola__back" onClick={onExit}>← Lições</button>
        <div>
          <h2 class="escola-lesson__title">{licao.titulo}</h2>
          <div class="module__sub">{NIVEL_NOME[licao.nivel]} · você joga de {licao.lado === 'w' ? 'brancas' : 'pretas'}</div>
        </div>
      </div>
      <div class="tabs escola-lesson__steps" role="tablist" aria-label="Passos da lição">
        {STEPS.map((s) => (
          <button key={s.id} type="button" role="tab" class="tabs__tab" aria-selected={step === s.id} onClick={() => setStep(s.id)}>{s.nome}</button>
        ))}
      </div>
      {step === 'aprender' && <Aprender licao={licao} passos={passos} me={me} onNext={() => setStep('praticar')} />}
      {step === 'praticar' && <Praticar key="p" licao={licao} me={me} onNext={() => setStep('jogar')} onExit={onExit} />}
      {step === 'jogar' && <Jogar key="j" licao={licao} me={me} startFen={finalFen} onExit={onExit} />}
    </div>
  );
}

function Aprender({ licao, passos, me, onNext }: { licao: Licao; passos: ReturnType<typeof passosDaLinha>; me: 'white' | 'black'; onNext: () => void }) {
  const [i, setI] = useState(0);
  const p = i > 0 ? passos[i - 1] : null;
  const nota = i > 0 ? licao.notas[i - 1] : undefined;
  const nome = i > 0 ? `${numeroLance(i - 1)} ${p!.san}` : '';
  const texto = i === 0 ? `${licao.resumo} Use as setas para ver a linha lance a lance.` : nota ? `${nome}: ${nota}` : `${nome}. ${ehLanceDoAluno(licao.lado, i - 1) ? 'Seu lado.' : 'Resposta do adversário.'}`;
  const fim = i === passos.length;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <Board fen={p ? p.fen : START} orientation={me} lastMove={p ? [p.from, p.to] : undefined} check={p?.san.includes('+') || p?.san.includes('#')} label={`Tabuleiro: ${licao.titulo}`} />
        <div class="actions">
          <Button variant="ghost" onClick={() => setI(0)} disabled={i === 0} aria-label="Voltar ao início">⏮</Button>
          <Button variant="secondary" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>‹ Voltar</Button>
          <Button onClick={() => setI((n) => Math.min(passos.length, n + 1))} disabled={fim}>Avançar ›</Button>
        </div>
        <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={passos.length} aria-valuenow={i}><i style={{ width: `${(i / passos.length) * 100}%` }} /></div>
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach">
          <CoachBubble text={texto} mood={fim ? 'feliz' : 'neutro'} />
          <SpeakButton text={texto} />
        </div>
        {i === 0 && (
          <Card title="Ideias-chave">
            <ul class="escola__ideias">{licao.ideias.map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
        )}
        {fim && <Button onClick={onNext}>Praticar esta linha</Button>}
      </div>
    </div>
  );
}

function Praticar({ licao, me, onNext, onExit }: { licao: Licao; me: 'white' | 'black'; onNext: () => void; onExit: () => void }) {
  const passos = useMemo(() => passosDaLinha(licao), [licao]);
  const game = useRef(new Chess());
  const st = useRef({ i: 0, erros: 0, over: false });
  const timers = useRef<number[]>([]);
  const [fen, setFen] = useState(START);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [seta, setSeta] = useState<{ from: string; to: string }[] | undefined>();
  const [nota, setNota] = useState('');
  const [erros, setErros] = useState(0);
  const [fim, setFim] = useState<number | null>(null);
  const [rodada, setRodada] = useState(0);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const apply = (idx: number) => {
    const p = passos[idx];
    game.current.move(p.san);
    st.current.i = idx + 1;
    setFen(game.current.fen()); setLast([p.from, p.to]);
  };
  function avancar() {
    const s = st.current;
    if (s.i >= passos.length) {
      s.over = true;
      const n = starsForErrors(s.erros);
      saveEscolaStars(kv(), licao.id, n);
      setFim(n);
      return;
    }
    if (!ehLanceDoAluno(licao.lado, s.i)) later(() => { apply(s.i); avancar(); }, 550);
  }
  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    game.current = new Chess(); st.current = { i: 0, erros: 0, over: false };
    setFen(START); setLast(undefined); setSeta(undefined); setNota(''); setErros(0); setFim(null);
    avancar();
    return () => { timers.current.forEach(clearTimeout); };
  }, [rodada]);

  function onMove(from: string, to: string, promo?: string) {
    const s = st.current;
    if (s.over || !ehLanceDoAluno(licao.lado, s.i)) return;
    const esperado = passos[s.i];
    if (lanceCerto(game.current.fen(), esperado.san, from, to, promo)) {
      setSeta(undefined);
      const n = licao.notas[s.i];
      setNota(n ? `Isso! ${n}` : 'Isso mesmo!');
      apply(s.i); avancar();
      return;
    }
    s.erros += 1; setErros(s.erros);
    setSeta([{ from: esperado.from, to: esperado.to }]);
    setNota('Não foi esse. A seta mostra o lance certo: jogue-o para continuar.');
  }

  const minhaVez = fim === null && ehLanceDoAluno(licao.lado, st.current.i);
  const dests = useMemo(() => (minhaVez ? legalDests(game.current.fen()) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = fim !== null
    ? fim === 3 ? 'Linha perfeita, sem erros! Três estrelas.' : fim === 2 ? 'Muito bem! Com poucos erros. Tente de novo para três estrelas.' : 'Você completou a linha. Repita para fixar e ganhar mais estrelas.'
    : nota || (minhaVez ? 'Sua vez: qual é o próximo lance da linha?' : 'Adversário jogando…');
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>Erros: <strong>{erros}</strong></span>{fim !== null && <Stars n={fim} />}</div>
        <Board fen={fen} orientation={me} lastMove={last} arrows={seta} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={onMove} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} mood={fim !== null ? 'feliz' : seta ? 'alerta' : 'neutro'} /><SpeakButton text={texto} /></div>
        <div class="actions">
          {fim !== null && <Button onClick={onNext}>Jogar a partir daqui</Button>}
          <Button variant="secondary" onClick={() => setRodada((n) => n + 1)}>{fim !== null ? 'Praticar de novo' : 'Recomeçar'}</Button>
          <Button variant="ghost" onClick={onExit}>Voltar à lista</Button>
        </div>
        <p class="muted">Estrelas: 3 sem erro, 2 com até 2 erros, 1 com mais. Melhor resultado: <Stars n={loadEscola(kv())[licao.id] ?? 0} /></p>
      </div>
    </div>
  );
}

const NIVEIS_BOT = LEVELS.filter((l) => l.id <= 3);

function Jogar({ licao, me, startFen, onExit }: { licao: Licao; me: 'white' | 'black'; startFen: string; onExit: () => void }) {
  const lado = licao.lado;
  const game = useRef(new Chess(startFen));
  const run = useRef({ gen: 0, over: false });
  const alive = useRef(true);
  const [nivel, setNivel] = useState(2);
  const [fen, setFen] = useState(startFen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [pensando, setPensando] = useState(false);
  const [msg, setMsg] = useState('');
  const [fim, setFim] = useState('');
  const [err, setErr] = useState('');
  const [sans, setSans] = useState<string[]>([]);
  const lv = LEVELS.find((l) => l.id === nivel) ?? LEVELS[1];

  useEffect(() => () => { alive.current = false; }, []);

  function verificar(): boolean {
    const g = game.current;
    if (!g.isGameOver()) return false;
    run.current.over = true;
    const vencedorEhAluno = g.isCheckmate() && g.turn() !== lado;
    setFim(g.isCheckmate() ? (vencedorEhAluno ? 'Xeque-mate! Você venceu.' : 'Xeque-mate. O treinador venceu desta vez.') : g.isStalemate() ? 'Empate por afogamento.' : 'Empate.');
    return true;
  }

  async function vezDoBot(gen: number) {
    const g = game.current;
    if (run.current.over || g.turn() === lado || verificar()) return;
    setPensando(true); setErr('');
    try {
      const eng = await getEngine();
      const r = await eng.analyze(g.fen(), { depth: lv.depth, movetimeMs: lv.movetimeMs, skill: lv.skill });
      if (!alive.current || gen !== run.current.gen) return;
      const uci = r.bestMove;
      if (!uci || !UCI_RE.test(uci)) { setErr('O motor não achou um lance. Reinicie.'); return; }
      const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]); setMsg('');
      verificar();
    } catch {
      if (alive.current && gen === run.current.gen) setErr('O motor não respondeu. Toque em Reiniciar.');
    } finally {
      if (alive.current && gen === run.current.gen) setPensando(false);
    }
  }
  useEffect(() => { void vezDoBot(run.current.gen); }, []);

  function onMove(from: string, to: string, promo?: string) {
    const g = game.current;
    if (run.current.over || pensando || g.turn() !== lado) return;
    let m;
    try { m = g.move({ from, to, promotion: promo }); } catch { setFen(g.fen()); return; }
    setFen(g.fen()); setLast([m.from, m.to]); setSans((s) => [...s, m.san]);
    if (!verificar()) void vezDoBot(run.current.gen);
  }
  function reiniciar() {
    run.current = { gen: run.current.gen + 1, over: false };
    game.current = new Chess(startFen);
    setFen(startFen); setLast(undefined); setSans([]); setFim(''); setErr(''); setPensando(false); setMsg('');
    void vezDoBot(run.current.gen);
  }
  function desistir() {
    run.current.over = true; run.current.gen += 1; setPensando(false);
    setFim('Você desistiu. Tudo bem: reinicie e tente aplicar as ideias da linha.');
  }

  const minhaVez = !fim && !pensando && game.current.turn() === lado;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = fim || msg || (pensando ? '' : `Partida livre a partir da linha. Aplique as ideias: ${licao.ideias[0]}`);
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="chips" role="group" aria-label="Nível do treinador">
          {NIVEIS_BOT.map((l) => (
            <button key={l.id} type="button" class="chip" aria-pressed={nivel === l.id} onClick={() => setNivel(l.id)}>{l.nome}</button>
          ))}
        </div>
        <Board fen={fen} orientation={me} lastMove={last} check={game.current.inCheck()} movable={minhaVez ? me : undefined} dests={dests} onMove={onMove} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} thinking={pensando} mood={fim.startsWith('Xeque-mate! Você') ? 'feliz' : 'neutro'} />{texto && <SpeakButton text={texto} />}</div>
        {err && <p class="muted" role="alert">{err}</p>}
        {sans.length > 0 && <p class="muted escola__sans">Lances: {sans.join(' ')}</p>}
        <div class="actions">
          <Button variant="secondary" onClick={reiniciar}>Reiniciar</Button>
          <Button variant="ghost" onClick={desistir} disabled={!!fim}>Desistir</Button>
          <Button variant="ghost" onClick={onExit}>Voltar à lista</Button>
        </div>
      </div>
    </div>
  );
}
