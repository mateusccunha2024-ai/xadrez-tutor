import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { marcarAtividade } from '../../progress/jornadaServico';
import { Chess } from 'chess.js';
import { Button, CoachBubble } from '../../ui';
import { TabuleiroEscola } from './EscolaTabuleiro';
import { tocarSom } from './escolaFx';
import { formatarTempo, segundosRestantes } from './escolaProva';
import { textoDica } from './escolaDicas';
import { gerarPorque, responderPorque, type Porque } from './escolaPorque';
import { SpeakButton } from '../../platform/SpeakButton';
import type { Exercicio } from '../../content/escola';
import { legalDests } from './logic';
import { lanceResolve, nomeTema } from './escolaMetodoDados';

export interface FimSerie { acertos: number; total: number; tempo?: number }

interface Props {
  lista: Exercicio[];
  /** Chamado uma vez por exercício, ao terminar. `correto` = sem erro e sem pedir a solução. */
  onResultado?: (ex: Exercicio, correto: boolean) => void;
  onFim: (r: FimSerie) => void;
  onSair?: () => void;
  /** Texto do botão final. */
  rotuloFim?: string;
  /** Modo prova: segundos por posição. Sem dicas, sem "Por que?"; tempo esgotado conta como erro. */
  tempoSeg?: number;
}

/** Série de exercícios: o aluno joga os lances de índice par da solução; o adversário responde os ímpares. */
export default function Exercicios({ lista, onResultado, onFim, onSair, rotuloFim = 'Concluir', tempoSeg }: Props) {
  const [i, setI] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [tempos, setTempos] = useState(0);
  const total = lista.length;
  // enquanto a série roda, a tela "Subiu de nível!" espera (não interrompe o exercício)
  useEffect(() => { marcarAtividade(true); return () => marcarAtividade(false); }, []);
  if (!total) return <p class="muted">Nenhum exercício disponível.</p>;
  const ex = lista[i];
  return (
    <Um
      key={ex.id + ':' + i}
      ex={ex}
      numero={i + 1}
      total={total}
      tempoSeg={tempoSeg}
      onFeito={(correto, tempo) => {
        onResultado?.(ex, correto);
        if (correto) setAcertos((a) => a + 1);
        if (tempo) setTempos((t) => t + 1);
      }}
      proximo={() => {
        if (i + 1 >= total) onFim({ acertos: acertos, total, tempo: tempos });
        else setI(i + 1);
      }}
      ultimo={i + 1 >= total}
      rotuloFim={rotuloFim}
      onSair={onSair}
    />
  );
}

function Um({ ex, numero, total, onFeito, proximo, ultimo, rotuloFim, onSair, tempoSeg }: { ex: Exercicio; numero: number; total: number; onFeito: (correto: boolean, tempo?: boolean) => void; proximo: () => void; ultimo: boolean; rotuloFim: string; onSair?: () => void; tempoSeg?: number }) {
  const game = useRef(new Chess(ex.fen));
  const st = useRef({ passo: 0, erros: 0, revelou: false, feito: false });
  const timers = useRef<number[]>([]);
  const [fen, setFen] = useState(ex.fen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [seta, setSeta] = useState<{ from: string; to: string }[] | undefined>();
  const [msg, setMsg] = useState('');
  const [erros, setErros] = useState(0);
  const [feito, setFeito] = useState<null | boolean>(null);
  const [humor, setHumor] = useState<'neutro' | 'feliz' | 'alerta'>('neutro');
  const [reacao, setReacao] = useState<'' | 'ok' | 'erro'>('');
  const [porque, setPorque] = useState<Porque | null>(null);
  const continuar = useRef<((prefixo: string) => void) | null>(null);
  const inicio = useRef(Date.now());
  const [resta, setResta] = useState(tempoSeg ?? 0);
  const [esgotou, setEsgotou] = useState(false);
  const prova = tempoSeg !== undefined;
  const cor = useMemo(() => (new Chess(ex.fen).turn() === 'w' ? 'white' : 'black') as 'white' | 'black', [ex.fen]);

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    if (!prova) return;
    // O relógio pausa com o app em segundo plano (aba escondida): o tempo escondido é devolvido ao aluno.
    let escondidoDesde: number | null = typeof document !== 'undefined' && document.hidden ? Date.now() : null;
    const onVis = () => {
      if (document.hidden) { escondidoDesde ??= Date.now(); }
      else if (escondidoDesde !== null) { inicio.current += Date.now() - escondidoDesde; escondidoDesde = null; }
    };
    document.addEventListener('visibilitychange', onVis);
    const id = window.setInterval(() => {
      if (st.current.feito) { window.clearInterval(id); return; }
      if (escondidoDesde !== null) return;
      const r = segundosRestantes(inicio.current, Date.now(), tempoSeg!);
      setResta(r);
      if (r <= 0) {
        window.clearInterval(id);
        st.current.revelou = true; setEsgotou(true); setSeta(undefined); tocarSom('erro');
        terminar(true);
      }
    }, 250);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  const reagir = (tipo: 'ok' | 'erro') => {
    setReacao(tipo); setHumor(tipo === 'ok' ? 'feliz' : 'alerta'); tocarSom(tipo === 'ok' ? 'acerto' : 'erro');
    later(() => { setReacao(''); setHumor('neutro'); }, 900);
  };
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  function terminar(tempo = false) {
    const s = st.current;
    if (s.feito) return;
    s.feito = true;
    const ok = s.erros === 0 && !s.revelou;
    setFeito(ok); onFeito(ok, tempo);
  }
  function aplicar(san: string) {
    const m = game.current.move(san);
    setFen(game.current.fen()); setLast([m.from, m.to]);
    st.current.passo += 1;
  }
  function vezDoAdversario() {
    const s = st.current;
    if (s.passo >= ex.solucao.length) { terminar(); return; }
    if (s.passo % 2 === 1) later(() => { aplicar(ex.solucao[s.passo]); vezDoAdversario(); }, 500);
  }

  function onMove(from: string, to: string, promo?: string) {
    const s = st.current;
    if (s.feito || s.passo % 2 !== 0 || s.passo >= ex.solucao.length) return;
    if (lanceResolve(ex, s.passo, from, to, promo, game.current.fen())) {
      setSeta(undefined);
      const fenAntes = game.current.fen();
      const primeiro = s.passo === 0;
      let m;
      try { m = game.current.move({ from, to, promotion: promo }); } catch { return; }
      // se o lance aceito não é o da solução (outro mate), a linha termina aqui
      const esperado = ex.solucao[s.passo];
      s.passo += 1; setFen(game.current.fen()); setLast([m.from, m.to]);
      if (m.san !== esperado && game.current.isCheckmate()) s.passo = ex.solucao.length;
      if (!prova) reagir('ok');
      const base = s.passo >= ex.solucao.length ? 'Isso! Exercício resolvido.' : 'Isso! Continue.';
      const seguir = (prefixo: string) => { setMsg(prefixo ? `${prefixo} ${base}` : base); vezDoAdversario(); };
      if (!prova && primeiro) { setPorque(gerarPorque(fenAntes, m.san)); continuar.current = seguir; setMsg(''); return; }
      seguir('');
      return;
    }
    s.erros += 1; setErros(s.erros); if (!prova) reagir('erro');
    setFen(game.current.fen());
    const alvo = ex.solucao[s.passo];
    setMsg(`Não foi esse, e tudo bem. ${textoDica(s.erros >= 2 ? 3 : 1)}`);
    if (s.erros >= 2) { try { const m = new Chess(game.current.fen()).move(alvo); setSeta([{ from: m.from, to: m.to }]); } catch { /* sem seta */ } }
  }
  function responderPorque_(id: string) {
    if (!porque) return;
    const r = responderPorque(porque, id);
    setPorque(null);
    const c = continuar.current; continuar.current = null;
    c?.(r.texto);
  }
  function pularPorque() { setPorque(null); const c = continuar.current; continuar.current = null; c?.(''); }
  function verSolucao() {
    const s = st.current;
    if (s.feito) return;
    s.revelou = true;
    const alvo = ex.solucao[s.passo];
    try { const m = new Chess(game.current.fen()).move(alvo); setSeta([{ from: m.from, to: m.to }]); } catch { /* sem seta */ }
    setMsg(`A solução é ${ex.solucao.join(' ')}. Jogue o lance indicado para ver o resto.`);
  }

  const minhaVez = feito === null && !porque && st.current.passo % 2 === 0;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = porque ? porque.pergunta
    : feito !== null
    ? (esgotou ? 'Tempo esgotado! Conta como erro.' : prova ? (feito ? 'Certo!' : 'Errou esta.') : feito ? 'Muito bem! Acertou de primeira.' : 'Resolvido, mas com ajuda. Esta posição vai para a sua revisão.')
    : msg || `Sua vez (${cor === 'white' ? 'brancas' : 'pretas'}). Tema: ${nomeTema(ex.tema)}.`;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>Exercício <strong>{numero}/{total}</strong></span><span>Erros: <strong>{erros}</strong></span>{prova && feito === null && <span class={`escola-timer${resta <= 10 ? ' escola-timer--fim' : ''}`} role="timer" aria-label={`Tempo restante ${formatarTempo(resta)}`}>{formatarTempo(resta)}</span>}</div>
        <TabuleiroEscola dicas={!prova} fen={fen} orientation={cor} lastMove={last} arrows={seta} check={game.current.inCheck()} movable={minhaVez ? cor : undefined} dests={dests} onMove={onMove} label={`Exercício ${numero}: ${nomeTema(ex.tema)}`} />
      </div>
      <div class="escola-lesson__side">
        <div class={`escola__coach${reacao ? ` escola__coach--${reacao}` : ''}`}>
          <CoachBubble text={texto} mood={feito === true ? 'feliz' : humor !== 'neutro' ? humor : seta ? 'alerta' : 'neutro'}
            options={porque?.opcoes} onPick={responderPorque_} />
          <SpeakButton text={texto} />
        </div>
        <div class="actions">
          {porque && <Button variant="ghost" onClick={pularPorque}>Pular</Button>}
          {feito !== null && <Button onClick={proximo}>{ultimo ? rotuloFim : prova ? 'Próxima posição' : 'Próximo exercício'}</Button>}
          {feito === null && !prova && !porque && <Button variant="secondary" onClick={verSolucao}>Ver solução</Button>}
          {onSair && <Button variant="ghost" onClick={onSair}>Sair</Button>}
        </div>
      </div>
    </div>
  );
}
