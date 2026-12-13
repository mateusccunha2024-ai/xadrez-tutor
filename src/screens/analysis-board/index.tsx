import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sanTela } from '../../coach';
import { lerTela } from '../../platform/tela';
import { evalBarPercent, formatEval } from '../../chess/eval';
import { legalDests } from '../../analysis/moments';
import { Board, Button, Card, EvalBar, Toast, Icone, ModoAula } from '../../ui';
import type { PromoPiece } from '../../ui/board-logic';
import { getEngine } from '../../services';
import { comprimirImagem } from '../../social/media';
import {
  deleteStudy, fenAt, fenFromPlacement, loadStudies, parseImport, pgnOf, placementFromFen, playAt, saveStudy, squareFromPoint,
  validateBuilt, type Estudo, type Placement,
} from './logic';
import '../play/play.css';
import './analysis-board.css';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const DEPTH = 12;
const GLYPH: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NOME: Record<string, string> = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };
const PALETTE = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];

interface Ev { pct: number; label: string; best: string | null }

export default function AnalysisBoard() {
  const [start, setStart] = useState(START);
  const [sans, setSans] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [engineOn, setEngineOn] = useState(false);
  const [ev, setEv] = useState<Ev | null>(null);
  const [studies, setStudies] = useState<Estudo[]>(() => loadStudies());
  const [name, setName] = useState('');
  const [toast, setToast] = useState('');
  const [building, setBuilding] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const fotoIn = useRef<HTMLInputElement>(null);
  const [aula, setAula] = useState(false);

  const fen = useMemo(() => fenAt(start, sans, idx), [start, sans, idx]);
  const dests = useMemo(() => legalDests(fen), [fen]);
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const over = useMemo(() => { try { return new Chess(fen).isGameOver(); } catch { return false; } }, [fen]);

  // Motor ligado: avalia a posição atual (resultados antigos são descartados).
  useEffect(() => {
    if (!engineOn || building || over) { setEv(null); return; }
    let stale = false;
    setEv(null);
    (async () => {
      try {
        const a = await (await getEngine()).analyze(fen, { depth: DEPTH });
        if (stale) return;
        const sign = turn === 'w' ? 1 : -1;
        setEv({
          pct: evalBarPercent(a.scoreCp === null ? null : sign * a.scoreCp, a.mate === null ? null : sign * a.mate),
          label: formatEval(a.scoreCp === null ? null : sign * a.scoreCp, a.mate === null ? null : sign * a.mate),
          best: a.bestMove,
        });
      } catch { if (!stale) setToast('O motor não respondeu. Tente de novo.'); }
    })();
    return () => { stale = true; };
  }, [engineOn, fen, building]);

  const lastMove = useMemo<[string, string] | undefined>(() => {
    if (idx === 0) return undefined;
    try {
      const c = new Chess(fenAt(start, sans, idx - 1));
      const m = c.move(sans[idx - 1]!);
      return [m.from, m.to];
    } catch { return undefined; }
  }, [start, sans, idx]);
  const arrows = useMemo(() => (engineOn && ev?.best ? [{ from: ev.best.slice(0, 2), to: ev.best.slice(2, 4), tone: 'green' as const }] : []), [engineOn, ev]);

  function onMove(from: string, to: string, promo?: PromoPiece) {
    const r = playAt(start, sans, idx, from, to, promo);
    if (!r) return;
    setSans(r.sans);
    setIdx(idx + 1);
  }

  async function escolherFoto(e: Event) {
    const inp = e.target as HTMLInputElement;
    const arq = inp.files?.[0];
    inp.value = '';
    if (!arq) return;
    try {
      const blob = await comprimirImagem(arq);
      setFoto((antiga) => { if (antiga) URL.revokeObjectURL(antiga); return URL.createObjectURL(blob); });
      setBuilding(true);
    } catch { setToast('Não consegui abrir essa foto. Tente outra.'); }
  }

  function load() {
    const r = parseImport(text);
    if (!r.ok) { setError(r.error); return; }
    setError('');
    setStart(r.start); setSans(r.sans); setIdx(0);
    setText('');
  }

  function save() {
    try {
      setStudies(saveStudy(name, pgnOf(start, sans)));
      setName('');
      setToast('Estudo salvo.');
    } catch { setToast('Não consegui salvar este estudo.'); }
  }

  function open(e: Estudo) {
    const r = parseImport(e.pgn);
    if (!r.ok) { setToast('Este estudo está com problema.'); return; }
    setStart(r.start); setSans(r.sans); setIdx(0); setError('');
  }

  if (building) {
    return (
      <Builder
        initial={fen}
        flipped={flipped}
        foto={foto}
        onCancel={() => { setBuilding(false); setFoto(null); }}
        onUse={(f) => { setStart(f); setSans([]); setIdx(0); setBuilding(false); setFoto(null); setError(''); }}
      />
    );
  }

  const orientation = flipped ? 'black' : 'white';
  if (aula) {
    return <ModoAula fen={fen} orientation={orientation} lastMove={lastMove} legenda={idx > 0 ? `${Math.ceil(idx / 2)}${idx % 2 ? '.' : '...'} ${sans[idx - 1]}` : 'Posição inicial'} onAnterior={idx > 0 ? () => setIdx(idx - 1) : undefined} onProximo={idx < sans.length ? () => setIdx(idx + 1) : undefined} onFechar={() => setAula(false)} />;
  }
  return (
    <div class="stack ab">
      <h1 class="screen-title">Tabuleiro de análise</h1>
      {engineOn && <EvalBar whitePercent={ev?.pct ?? 50} label={ev?.label ?? '…'} />}
      <Board
        fen={fen}
        orientation={orientation}
        lastMove={lastMove}
        arrows={arrows}
        movable={over ? undefined : 'both'}
        dests={dests}
        onMove={onMove}
        label="Tabuleiro de análise"
      />
      <div class="row ab__nav">
        <Button variant="secondary" onClick={() => setIdx(0)} disabled={idx === 0} aria-label="Ir ao início">«</Button>
        <Button variant="secondary" onClick={() => setIdx(idx - 1)} disabled={idx === 0} aria-label="Lance anterior">‹ Voltar</Button>
        <span class="muted" aria-live="polite">{idx} / {sans.length}</span>
        <Button variant="secondary" onClick={() => setIdx(idx + 1)} disabled={idx >= sans.length} aria-label="Próximo lance">Avançar ›</Button>
        <Button variant="secondary" onClick={() => setIdx(sans.length)} disabled={idx >= sans.length} aria-label="Ir ao fim">»</Button>
      </div>
      {sans.length > 0 && (
        <ol class="mlist" aria-label="Lista de lances">
          {sans.map((s, i) => (
            <li key={i}>
              {i % 2 === 0 && <span class="mlist__n">{i / 2 + 1}.</span>}
              <button type="button" class="mlist__mv" aria-pressed={i + 1 === idx} onClick={() => setIdx(i + 1)}><span class="mlist__san">{sanTela(s, lerTela().figuras)}</span></button>
            </li>
          ))}
        </ol>
      )}
      <div class="row">
        <Button variant={engineOn ? 'primary' : 'secondary'} aria-pressed={engineOn} onClick={() => setEngineOn(!engineOn)}>{engineOn ? 'Motor ligado' : 'Motor desligado'}</Button>
        <Button variant="secondary" onClick={() => setFlipped(!flipped)}>Virar tabuleiro</Button>
        <Button variant="secondary" onClick={() => setBuilding(true)}>Montar posição</Button>
        <Button variant="secondary" onClick={() => fotoIn.current?.click()}>Montar com foto</Button>
        <input ref={fotoIn} type="file" accept="image/*" hidden onChange={(e) => void escolherFoto(e)} />
        <Button variant="secondary" onClick={() => setAula(true)}>Modo aula (TV)</Button>
      </div>
      <p class="muted">Montar com foto: escolha uma foto do tabuleiro de verdade e monte as peças por cima dela. O app não reconhece as peças sozinho: o reconhecimento é manual.</p>
      {engineOn && over && <p class="muted">A partida acabou nesta posição.</p>}

      <section class="stack" aria-labelledby="ab-imp">
        <h2 id="ab-imp" class="sec-title">Colar FEN ou PGN</h2>
        <textarea class="ab__text" rows={3} value={text} aria-label="FEN ou PGN" aria-invalid={error ? 'true' : undefined} placeholder="Cole aqui uma FEN ou um PGN" onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        {error && <p class="ab__err" role="alert">{error}</p>}
        <Button variant="secondary" onClick={load}>Carregar</Button>
      </section>

      <section class="stack" aria-labelledby="ab-est">
        <h2 id="ab-est" class="sec-title">Meus estudos</h2>
        <div class="row ab__save">
          <input class="ab__input" value={name} aria-label="Nome do estudo" placeholder="Nome do estudo" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <Button onClick={save}>Salvar estudo</Button>
        </div>
        {studies.length === 0 ? <p class="muted">Nenhum estudo salvo ainda.</p> : (
          <ul class="ab__list">
            {studies.map((e) => (
              <li key={e.id}>
                <Card>
                  <div class="row ab__item">
                    <strong>{e.nome}</strong>
                    <span class="row">
                      <Button size="sm" variant="secondary" onClick={() => open(e)}>Abrir</Button>
                      <Button size="sm" variant="ghost" onClick={() => setStudies(deleteStudy(e.id))} aria-label={`Apagar ${e.nome}`}>Apagar</Button>
                    </span>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Button variant="ghost" full href="#/play">Voltar</Button>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

function Builder({ initial, flipped, foto, onCancel, onUse }: { initial: string; flipped: boolean; foto?: string | null; onCancel: () => void; onUse: (fen: string) => void }) {
  const [placement, setPlacement] = useState<Placement>(() => placementFromFen(initial));
  const [turn, setTurn] = useState<'w' | 'b'>(initial.split(' ')[1] === 'b' ? 'b' : 'w');
  const [tool, setTool] = useState<string>('P'); // peça ou '' = borracha
  const [error, setError] = useState('');
  const [opac, setOpac] = useState(55);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { if (foto && placement.size > 0 && initial === START) setPlacement(new Map()); }, []); // com foto, começa vazio: as peças são as da foto
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto); }, [foto]);
  const fen = fenFromPlacement(placement, turn);
  const orientation = flipped ? 'black' : 'white';

  function tap(e: MouseEvent) {
    const host = wrap.current?.querySelector('.board__host') as HTMLElement | null;
    if (!host) return;
    const sq = squareFromPoint(e.clientX, e.clientY, host.getBoundingClientRect(), orientation);
    if (!sq) return;
    const next = new Map(placement);
    if (tool) next.set(sq, tool); else next.delete(sq);
    setPlacement(next);
    setError('');
  }
  function use() {
    const err = validateBuilt(fen);
    if (err) { setError(err); return; }
    onUse(fen);
  }

  return (
    <div class="stack ab">
      <h1 class="screen-title">Montar posição</h1>
      <p class="muted">{foto ? 'A foto fica por baixo do tabuleiro. Copie as peças da foto: escolha uma peça e toque na casa. O reconhecimento é manual: o app não identifica as peças sozinho. Ajuste a transparência para enxergar a foto.' : 'Escolha uma peça e toque na casa para colocá-la. A borracha tira a peça da casa.'}</p>
      <div ref={wrap} class={foto ? 'ab__edit ab__edit--foto' : 'ab__edit'} onClick={tap as any}>
        {foto && <img class="ab__foto" src={foto} alt="Foto do tabuleiro físico" />}
        <div class="ab__fotoboard" style={foto ? { opacity: opac / 100 } : undefined}>
          <Board fen={fen} orientation={orientation} label="Tabuleiro para montar a posição" />
        </div>
      </div>
      {foto && (
        <label class="pf-row">
          <span>Transparência do tabuleiro</span>
          <input type="range" min={20} max={90} step={5} value={opac} aria-label="Visibilidade do tabuleiro sobre a foto" onInput={(e) => setOpac(Number((e.target as HTMLInputElement).value))} />
        </label>
      )}
      <div class="ab__pal" role="radiogroup" aria-label="Peça a colocar">
        {PALETTE.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={tool === p} class="ab__pc" aria-label={`${p === p.toUpperCase() ? 'Branco' : 'Preto'}: ${NOME[p.toLowerCase()]}`} onClick={() => setTool(p)}><Icone de={GLYPH[p]} size={26} class={p === p.toUpperCase() ? undefined : 'ico-solid'} /></button>
        ))}
        <button type="button" role="radio" aria-checked={tool === ''} class="ab__pc ab__pc--txt" onClick={() => setTool('')}>Borracha</button>
      </div>
      <div class="seg" role="radiogroup" aria-label="Quem joga">
        {([['w', 'Brancas jogam'], ['b', 'Pretas jogam']] as const).map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={turn === k} class="seg__btn" onClick={() => setTurn(k)}>{label}</button>
        ))}
      </div>
      {error && <p class="ab__err" role="alert">{error}</p>}
      <div class="row">
        <Button variant="secondary" onClick={() => { setPlacement(placementFromFen(START)); setTurn('w'); setError(''); }}>Posição inicial</Button>
        <Button variant="secondary" onClick={() => { setPlacement(new Map()); setError(''); }}>Limpar</Button>
      </div>
      <Button size="lg" full onClick={use}>{foto ? 'Analisar esta posição' : 'Usar esta posição'}</Button>
      <Button variant="ghost" full onClick={onCancel}>Cancelar</Button>
    </div>
  );
}
