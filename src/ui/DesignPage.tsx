import { useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { BauPalco, ConquistaToast, NivelPalco, PromocaoPalco, ResultadoPalco, VsPalco } from './fx';
import { dispararConfete } from './Confete';
import { voarAte } from './VoaAte';
import { ResolvidoFx } from './CinemaFx';
import { ESTADOS } from './mascotEstado';
import { ACESSORIOS, ACESSORIOS_LOJA } from '../platform/acessorios';
import { Board, Button, Card, CoachBubble, EmptyState, EvalBar, EXPRESSIONS, Mascot, Modal, MOVE_CLASS_ORDER, MoveBadge, ProgressRing, Skeleton, Toast, TopBar } from './index';

const FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
const PROMO_FEN = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1';

/** Demonstração do cinema do tabuleiro: posição antes e o lance de cada cena. */
const CENAS_DEMO: { nome: string; antes: string; san: string }[] = [
  { nome: 'Lance', antes: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', san: 'e4' },
  { nome: 'Captura', antes: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', san: 'exd5' },
  { nome: 'Xeque', antes: 'rnbqkbnr/ppppp1pp/8/5p2/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', san: 'Qh5+' },
  { nome: 'Promoção', antes: '3r4/4P3/8/8/8/8/k7/4K3 w - - 0 1', san: 'exd8=Q' },
  { nome: 'Xeque-mate', antes: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', san: 'Qxf7#' },
];

type Celebracao = 'nivel' | 'bau' | 'vs' | 'resultado' | 'liga' | 'conquista';
const CELEBRACOES: { id: Celebracao; nome: string }[] = [
  { id: 'nivel', nome: 'Subiu de nível' }, { id: 'bau', nome: 'Baú' }, { id: 'vs', nome: 'VS' },
  { id: 'resultado', nome: 'Resultado' }, { id: 'liga', nome: 'Promoção de liga' }, { id: 'conquista', nome: 'Conquista' },
];

/** Celebrações em tela cheia (usadas também pela bateria de desempenho: npm run perf:anim). */
function CelebracoesDemo() {
  const [c, setC] = useState<Celebracao | null>(null);
  const fechar = () => setC(null);
  return (
    <>
      <div class="row">
        {CELEBRACOES.map((x) => <Button key={x.id} variant="secondary" onClick={() => setC(x.id)}>{x.nome}</Button>)}
        <Button variant="secondary" onClick={(e) => dispararConfete({ origem: e.currentTarget as Element })}>Confete</Button>
      </div>
      {c === 'nivel' && <NivelPalco nivel={7} subiu={1} onFechar={fechar} />}
      {c === 'bau' && <BauPalco raridade="lendaria" moedas={120} xp={50} onFechar={fechar} />}
      {c === 'vs' && <VsPalco voce={{ nome: 'Você', rating: 1200 }} adversario={{ nome: 'Rival', rating: 1250 }} ritmo="5+0" onFechar={fechar} />}
      {c === 'resultado' && <ResultadoPalco tipo="vitoria" motivo="Xeque-mate" rating={{ de: 1200, para: 1212 }} onFechar={fechar} />}
      {c === 'liga' && <PromocaoPalco div={3} nome="Liga Prata" onFechar={fechar} />}
      {c === 'conquista' && <ConquistaToast rotulo="Conquista" nome="Primeiro mate" xp={20} onFechar={fechar} />}
    </>
  );
}

/** Posição de treino: cavalo branco em e5 pendurado (atacado pelo c6, sem defesa) e o bispo c4 pode capturar f7. */
const AVISOS_FEN = 'r1bqkbnr/pppp1ppp/2n5/4N3/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 4';

function destinos(fen: string): Map<string, string[]> {
  const g = new Chess(fen);
  const m = new Map<string, string[]>();
  for (const x of g.moves({ verbose: true })) m.set(x.from, [...(m.get(x.from) ?? []), x.to]);
  return m;
}

function CinemaDemo() {
  const [pos, setPos] = useState<{ fen: string; last?: [string, string]; check?: boolean; livre?: boolean }>({ fen: CENAS_DEMO[0].antes });
  const [ok, setOk] = useState(0);
  const tocar = (c: (typeof CENAS_DEMO)[number]) => {
    setPos({ fen: c.antes });
    // primeiro mostra a posição, depois joga o lance (o Board compara com a posição anterior)
    setTimeout(() => {
      const g = new Chess(c.antes);
      const m = g.move(c.san);
      setPos({ fen: g.fen(), last: [m.from, m.to], check: g.inCheck() });
    }, 450);
  };
  const jogar = (from: string, to: string, promotion?: string) => {
    const g = new Chess(pos.fen);
    try { g.move({ from, to, promotion: promotion ?? 'q' }); } catch { return; }
    setPos({ fen: g.fen(), last: [from, to], check: g.inCheck(), livre: true });
  };
  const brancas = pos.livre && pos.fen.split(' ')[1] === 'w';
  return (
    <>
      <div class="row">
        {CENAS_DEMO.map((c) => <Button key={c.nome} variant="secondary" onClick={() => tocar(c)}>{c.nome}</Button>)}
        <Button variant="secondary" onClick={() => setOk((n) => n + 1)}>Puzzle resolvido</Button>
        <Button variant="secondary" onClick={(e) => voarAte({ texto: '+25', de: e.currentTarget as Element, para: '#ds-moedas', tom: 'moeda' })}>Moedas voando</Button>
        <Button variant="secondary" onClick={() => setPos({ fen: AVISOS_FEN, livre: true })}>Avisos (toque numa peça)</Button>
      </div>
      <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 'var(--fs-sm)' }}>Moedas: <strong id="ds-moedas">120</strong></p>
      <Board
        fen={pos.fen} lastMove={pos.last} check={pos.check} label="Tabuleiro de demonstração do cinema"
        movable={brancas ? 'white' : undefined} dests={brancas ? destinos(pos.fen) : undefined} onMove={jogar} avisos={brancas}
        sobre={ok > 0 ? <ResolvidoFx key={ok} /> : undefined}
      />
    </>
  );
}

export function DesignPage() {
  const [modal, setModal] = useState(false);
  const [toast, setToast] = useState(false);
  const [pick, setPick] = useState('—');
  const [promo, setPromo] = useState('—');
  return (
    <>
      <TopBar title="Design system" backHref="#/" />
      <div class="stack">
        <h2 class="ds-sec">Mascote — Clever Hans</h2>
        <div class="row">
          {EXPRESSIONS.map((e) => (<figure key={e} style={{ margin: 0, textAlign: 'center' }}><Mascot expression={e} size={80} /><figcaption style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{e}</figcaption></figure>))}
          <figure style={{ margin: 0, textAlign: 'center' }}><img src={`${import.meta.env.BASE_URL}brand/icon-192.png`} width={48} height={48} alt="Ícone do app" /><figcaption style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>ícone 48px</figcaption></figure>
        </div>

        <h3>Estados</h3>
        <div class="row" style={{ flexWrap: 'wrap' }}>
          {ESTADOS.map((e) => (<figure key={e} style={{ margin: 0, textAlign: 'center' }}><Mascot estado={e} size={80} acessorios={{}} /><figcaption style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{e}</figcaption></figure>))}
        </div>
        <h3>Acessórios</h3>
        <div class="row" style={{ flexWrap: 'wrap' }}>
          {[...ACESSORIOS, ...ACESSORIOS_LOJA].map((a) => (<figure key={a.id} style={{ margin: 0, textAlign: 'center' }}><Mascot estado="comemorando" size={80} acessorios={{ [a.slot]: a.id }} /><figcaption style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{a.nome}</figcaption></figure>))}
        </div>

        <h2 class="ds-sec">Botões</h2>
        <div class="row">
          <Button>Primária</Button>
          <Button variant="secondary">Secundária</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button disabled>Desativado</Button>
        </div>
        <Button size="lg" full>Jogar agora</Button>

        <h2 class="ds-sec">Tabuleiro + professor</h2>
        <EvalBar whitePercent={64} label="+1.2" />
        <Board fen={FEN} arrows={[{ from: 'h5', to: 'f7', tone: 'red' }, { from: 'c4', to: 'f7', tone: 'green' }]} highlights={[{ square: 'f7', tone: 'yellow' }]} lastMove={['g8', 'f6']} />
        <CoachBubble text="Cuidado: a dama e o bispo miram f7. Você consegue ver o mate?" mood="alerta" options={[{ id: 'a', label: 'Mostrar a ameaça' }, { id: 'b', label: 'Dica' }]} onPick={setPick} />
        <p style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-sm)' }}>Opção escolhida: {pick}</p>
        <CoachBubble thinking />
        <EvalBar whitePercent={22} label="−2.8" />

        <h2 class="ds-sec">Cinema do tabuleiro</h2>
        <CinemaDemo />

        <h2 class="ds-sec">Celebrações</h2>
        <CelebracoesDemo />

        <h2 class="ds-sec">Promoção (jogue e8=D)</h2>
        <Board fen={PROMO_FEN} movable="white" dests={new Map([['e7', ['e8']]])} onMove={(f, t, p) => setPromo(`${f}${t}${p}`)} label="Tabuleiro de promoção" />
        <p style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-sm)' }}>Lance: {promo}</p>

        <h2 class="ds-sec">Classificação de lance</h2>
        <div class="row">{MOVE_CLASS_ORDER.map((k) => <MoveBadge key={k} kind={k} />)}</div>
        <div class="row">{MOVE_CLASS_ORDER.map((k) => <MoveBadge key={k} kind={k} compact />)}</div>

        <h2 class="ds-sec">Cartão e progresso</h2>
        <Card title="Lição do dia" href="#/train"><p>Garfos de cavalo · 5 min</p></Card>
        <Card title="Sequência" tone="accent"><p>7 dias seguidos. Continue assim!</p></Card>
        <div class="row">
          <ProgressRing value={72} label="Progresso da trilha" />
          <ProgressRing value={30} size={56} stroke={6} label="Meta diária">30%</ProgressRing>
        </div>

        <h2 class="ds-sec">Modal, aviso, vazio, esqueleto</h2>
        <div class="row">
          <Button variant="secondary" onClick={() => setModal(true)}>Abrir modal</Button>
          <Button variant="secondary" onClick={() => setToast(true)}>Mostrar aviso</Button>
        </div>
        <Skeleton label="Carregando" height="20px" />
        <Skeleton width="70%" />
        <Skeleton height="96px" radius="var(--r-lg)" />
        <Card><EmptyState title="Nenhum erro por aqui" text="Quando você errar um lance, ele aparece aqui para treinar." mood="feliz" action={<Button href="#/play">Jogar uma partida</Button>} /></Card>
      </div>
      {modal && (<Modal title="Sair da partida?" onClose={() => setModal(false)} actions={<><Button variant="ghost" onClick={() => setModal(false)}>Ficar</Button><Button onClick={() => setModal(false)}>Sair</Button></>}><p>O progresso desta partida será salvo.</p></Modal>)}
      {toast && <Toast message="Partida salva." onClose={() => setToast(false)} />}
    </>
  );
}
