import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, Card, CoachBubble } from '../../ui';
import { getJson } from '../../platform/update';
import {
  addLine, canSave, checkAnswer, dueLines, formatGames, formatSans, friendlyError, isOwnPly, loadRepertorio, makeExplorer, percents,
  playLine, removeLine, reviewLine, saveRepertorio, type ExplorerData, type RepLine,
} from './aberturas';
import { lancesDoLivro } from './escola';
import { kv, legalDests } from './logic';
import './aberturas.css';
import { PRIO, useVoltar } from '../../platform/voltar';

// Um cliente só (cache em memória vale para a sessão inteira).
const explorer = makeExplorer(getJson);

type Mode = 'explorar' | 'repertorio';
type Color = 'w' | 'b';

export default function AberturasTab() {
  const [mode, setMode] = useState<Mode>('explorar');
  const [lines, setLines] = useState<RepLine[]>(() => loadRepertorio(kv()));
  const update = (next: RepLine[]) => { setLines(next); saveRepertorio(kv(), next); };
  return (
    <>
      <Button href="#/aberturas">Todas as aberturas: aprender e treinar</Button>
      <div class="chips" role="group" aria-label="Modo">
        <button type="button" class="chip" aria-pressed={mode === 'explorar'} onClick={() => setMode('explorar')}>Explorar</button>
        <button type="button" class="chip" aria-pressed={mode === 'repertorio'} onClick={() => setMode('repertorio')}>Meu repertório ({lines.length})</button>
      </div>
      {mode === 'explorar' ? <Explore lines={lines} update={update} /> : <Repertoire lines={lines} update={update} />}
    </>
  );
}

function Wdl({ white, draws, black }: { white: number; draws: number; black: number }) {
  const [w, d, b] = percents(white, draws, black);
  return (
    <span class="wdl" role="img" aria-label={`Brancas ${w}%, empates ${d}%, pretas ${b}%`}>
      <span class="wdl__w" style={{ width: `${w}%` }}>{w >= 12 ? `${w}%` : ''}</span>
      <span class="wdl__d" style={{ width: `${d}%` }}>{d >= 12 ? `${d}%` : ''}</span>
      <span class="wdl__b" style={{ width: `${b}%` }}>{b >= 12 ? `${b}%` : ''}</span>
    </span>
  );
}

function Explore({ lines, update }: { lines: RepLine[]; update: (l: RepLine[]) => void }) {
  const [path, setPath] = useState<string[]>([]);
  const [color, setColor] = useState<Color>('w');
  const [data, setData] = useState<ExplorerData | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [retry, setRetry] = useState(0);
  const pos = useMemo(() => playLine(path) ?? playLine([])!, [path]);
  const lastName = useRef('');
  const book = useMemo(() => (err ? lancesDoLivro(pos.fen) : []), [err, pos.fen]);

  useEffect(() => {
    let stale = false;
    setLoading(true); setErr('');
    explorer.get(pos.fen).then((d) => { if (!stale) { setData(d); if (d.opening) lastName.current = d.opening; } })
      .catch((e) => { if (!stale) { setData(null); setErr(friendlyError(e)); } })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [pos.fen, retry]);

  const turn = new Chess(pos.fen).turn() === 'w' ? 'white' : 'black';
  const dests = useMemo(() => legalDests(pos.fen), [pos.fen]);
  const play = (uci: string) => { setMsg(''); setPath((p) => [...p, uci]); };
  const onMove = (from: string, to: string, promo?: string) => play(`${from}${to}${promo ?? ''}`);

  function save() {
    const name = (data?.opening ?? lastName.current) || formatSans(pos.sans);
    const r = addLine(lines, color, path, name, Date.now());
    if (r.added) update(r.lines);
    setMsg(r.added ? 'Linha salva no seu repertório.' : canSave(color, path.length) ? 'Essa linha já está no repertório.' : color === 'w' ? 'Jogue pelo menos um lance para salvar.' : 'Para as pretas, jogue pelo menos dois lances (o seu é o segundo).');
  }

  return (
    <>
      <div class="chips" role="group" aria-label="Meu lado">
        <button type="button" class="chip" aria-pressed={color === 'w'} onClick={() => setColor('w')}>Jogo de brancas</button>
        <button type="button" class="chip" aria-pressed={color === 'b'} onClick={() => setColor('b')}>Jogo de pretas</button>
      </div>
      <div class="stats">
        <strong>{data?.opening ?? (path.length ? lastName.current || 'Posição sem nome' : 'Posição inicial')}</strong>
        <span>{data?.eco ?? ''}</span>
      </div>
      <Board fen={pos.fen} orientation={color === 'w' ? 'white' : 'black'} lastMove={pos.last} movable={turn} dests={dests} onMove={onMove} />
      <p class="muted aberturas__path" aria-live="polite">{path.length ? formatSans(pos.sans) : 'Escolha um lance abaixo ou mexa no tabuleiro.'}</p>
      <div class="actions">
        <Button variant="secondary" onClick={() => setPath((p) => p.slice(0, -1))} disabled={!path.length}>Voltar lance</Button>
        <Button variant="ghost" onClick={() => setPath([])} disabled={!path.length}>Início</Button>
        <Button onClick={save}>Salvar linha</Button>
      </div>
      {msg && <p class="muted" role="status">{msg}</p>}
      <Card>
        {loading && <p class="muted" role="status">Consultando o Lichess…</p>}
        {err && (
          <div role="alert" class="aberturas__err">
            <p>{err}</p>
            <div class="actions">
              <Button variant="secondary" onClick={() => setRetry((n) => n + 1)}>Tentar de novo</Button>
              <Button onClick={() => { window.location.hash = '#/train?aba=escola'; }}>Aprender na Escola (sem internet)</Button>
            </div>
            {book.length > 0 ? (
              <>
                <p class="muted">Livro offline da Escola: lances das lições a partir desta posição.</p>
                <ul class="aberturas__moves" aria-label="Lances do livro da Escola">
                  {book.map((m) => (
                    <li key={m.uci}>
                      <button type="button" class="aberturas__move" onClick={() => play(m.uci)} aria-label={`Jogar ${m.san}, de ${m.linhas.join(', ')}`}>
                        <strong class="aberturas__san">{m.san}</strong>
                        <span class="aberturas__n">{m.linhas.slice(0, 3).join(' · ')}{m.linhas.length > 3 ? '…' : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p class="muted">Esta posição não está no livro offline da Escola.</p>}
          </div>
        )}
        {!loading && !err && data && (
          data.moves.length === 0 ? <p class="muted">Sem partidas registradas nesta posição.</p> : (
            <>
              <div class="stats"><span>{formatGames(data.games)} partidas (1600–1800, blitz e rápidas)</span></div>
              <Wdl white={data.white} draws={data.draws} black={data.black} />
              <ul class="aberturas__moves" aria-label="Lances mais jogados">
                {data.moves.map((m) => (
                  <li key={m.uci}>
                    <button type="button" class="aberturas__move" onClick={() => play(m.uci)} aria-label={`Jogar ${m.san}, ${formatGames(m.games)} partidas`}>
                      <strong class="aberturas__san">{m.san}</strong>
                      <span class="aberturas__n">{formatGames(m.games)}</span>
                      <Wdl white={m.white} draws={m.draws} black={m.black} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )
        )}
      </Card>
    </>
  );
}

function Repertoire({ lines, update }: { lines: RepLine[]; update: (l: RepLine[]) => void }) {
  const [queue, setQueue] = useState<{ line: RepLine; scheduled: boolean }[] | null>(null);
  const due = dueLines(lines, Date.now());

  useVoltar(!!queue?.length && (() => setQueue(null)), PRIO.tela);
  if (queue && queue.length) {
    const cur = queue[0];
    return (
      <Trainer
        key={cur.line.id + queue.length}
        line={cur.line}
        remaining={queue.length}
        onDone={(ok) => {
          if (cur.scheduled) update(lines.map((l) => (l.id === cur.line.id ? reviewLine(l, ok, Date.now()) : l)));
          setQueue((q) => (q && q.length > 1 ? q.slice(1) : null));
        }}
        onExit={() => setQueue(null)}
      />
    );
  }

  if (!lines.length) {
    return <Card><p>Seu repertório está vazio. Na aba Explorar, jogue uma linha e toque em "Salvar linha".</p></Card>;
  }
  return (
    <>
      <div class="stats"><span>Para revisar hoje: <strong>{due.length}</strong> de {lines.length}</span></div>
      <div class="actions">
        <Button disabled={!due.length} onClick={() => setQueue(due.map((line) => ({ line, scheduled: true })))}>Revisar agora</Button>
        <Button variant="secondary" onClick={() => setQueue(lines.map((line) => ({ line, scheduled: false })))}>Treinar todas</Button>
      </div>
      {!due.length && <p class="muted">Nada vence hoje. Treinar todas não muda a agenda de revisão.</p>}
      <ul class="lesson-list" aria-label="Linhas do repertório">
        {lines.map((l) => {
          const isDue = l.due <= Date.now();
          return (
            <li key={l.id} class="aberturas__line">
              <div class="aberturas__info">
                <div class="module__title">{l.name}</div>
                <div class="module__sub">{l.color === 'w' ? 'Brancas' : 'Pretas'} · {formatSans(playLine(l.ucis)?.sans ?? [])}</div>
                <div class="module__sub">{isDue ? 'Revisar hoje' : `Próxima revisão: ${new Date(l.due).toLocaleDateString('pt-BR')}`}</div>
              </div>
              <Button variant="ghost" onClick={() => update(removeLine(lines, l.id))} aria-label={`Apagar linha ${l.name}`}>Apagar</Button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Trainer({ line, remaining, onDone, onExit }: { line: RepLine; remaining: number; onDone: (ok: boolean) => void; onExit: () => void }) {
  const game = useRef(new Chess());
  const st = useRef({ i: 0, miss: false, over: false });
  const timers = useRef<number[]>([]);
  const [fen, setFen] = useState(game.current.fen());
  const [last, setLast] = useState<[string, string] | undefined>();
  const [tick, setTick] = useState(0);
  const [note, setNote] = useState('');
  const [done, setDone] = useState<boolean | null>(null);
  const me = line.color === 'w' ? 'white' : 'black';

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  function apply(uci: string) {
    const m = game.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
    st.current.i += 1;
    setFen(game.current.fen()); setLast([m.from, m.to]); setTick((t) => t + 1);
    return m.san;
  }
  function advance() {
    const s = st.current;
    if (s.i >= line.ucis.length) { s.over = true; setDone(!s.miss); return; }
    if (!isOwnPly(line.color, s.i)) later(() => { apply(line.ucis[s.i]); advance(); }, 500);
  }
  useEffect(() => { advance(); }, []);

  function onMove(from: string, to: string, promo?: string) {
    const s = st.current;
    if (s.over || !isOwnPly(line.color, s.i)) return;
    const uci = `${from}${to}${promo ?? ''}`;
    const expected = line.ucis[s.i];
    if (checkAnswer(line, s.i, uci)) { setNote(''); apply(expected); advance(); return; }
    // errou: mostra o certo (jogando por ele) e marca para revisar mais cedo
    s.miss = true;
    const san = apply(expected);
    setNote(`Não era esse. O lance da sua linha é ${san}.`);
    advance();
  }

  const myTurn = done === null && isOwnPly(line.color, st.current.i);
  const dests = useMemo(() => (myTurn ? legalDests(fen) : new Map<string, string[]>()), [fen, myTurn, tick]);
  const text = done === null
    ? note || (myTurn ? 'Sua vez: qual é o próximo lance da sua linha?' : 'Adversário jogando…')
    : done ? 'Linha completa, sem erros. Ótimo!' : 'Terminou, mas errou algum lance. Ela volta para revisar amanhã.';
  return (
    <>
      <div class="stats"><strong>{line.name}</strong><span>Faltam {remaining}</span></div>
      <Board fen={fen} orientation={me} lastMove={last} movable={myTurn ? me : undefined} dests={dests} onMove={onMove} />
      <CoachBubble text={text} mood={done === true ? 'feliz' : note ? 'alerta' : 'neutro'} />
      <div class="actions">
        {done !== null && <Button onClick={() => onDone(done)}>{remaining > 1 ? 'Próxima linha' : 'Concluir'}</Button>}
        <Button variant="ghost" onClick={onExit}>Sair</Button>
      </div>
    </>
  );
}
