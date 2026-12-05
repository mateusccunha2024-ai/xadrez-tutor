import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, Button, CoachBubble } from '../../ui';
import { SpeakButton } from '../../platform/SpeakButton';
import type { Exercicio } from '../../content/escola';
import { legalDests } from './logic';
import { lanceResolve, nomeTema } from './escolaMetodo';

export interface FimSerie { acertos: number; total: number }

interface Props {
  lista: Exercicio[];
  /** Chamado uma vez por exercício, ao terminar. `correto` = sem erro e sem pedir a solução. */
  onResultado?: (ex: Exercicio, correto: boolean) => void;
  onFim: (r: FimSerie) => void;
  onSair?: () => void;
  /** Texto do botão final. */
  rotuloFim?: string;
}

/** Série de exercícios: o aluno joga os lances de índice par da solução; o adversário responde os ímpares. */
export default function Exercicios({ lista, onResultado, onFim, onSair, rotuloFim = 'Concluir' }: Props) {
  const [i, setI] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const total = lista.length;
  if (!total) return <p class="muted">Nenhum exercício disponível.</p>;
  const ex = lista[i];
  return (
    <Um
      key={ex.id + ':' + i}
      ex={ex}
      numero={i + 1}
      total={total}
      onFeito={(correto) => {
        onResultado?.(ex, correto);
        if (correto) setAcertos((a) => a + 1);
      }}
      proximo={() => {
        if (i + 1 >= total) onFim({ acertos: acertos, total });
        else setI(i + 1);
      }}
      ultimo={i + 1 >= total}
      rotuloFim={rotuloFim}
      onSair={onSair}
    />
  );
}

function Um({ ex, numero, total, onFeito, proximo, ultimo, rotuloFim, onSair }: { ex: Exercicio; numero: number; total: number; onFeito: (correto: boolean) => void; proximo: () => void; ultimo: boolean; rotuloFim: string; onSair?: () => void }) {
  const game = useRef(new Chess(ex.fen));
  const st = useRef({ passo: 0, erros: 0, revelou: false, feito: false });
  const timers = useRef<number[]>([]);
  const [fen, setFen] = useState(ex.fen);
  const [last, setLast] = useState<[string, string] | undefined>();
  const [seta, setSeta] = useState<{ from: string; to: string }[] | undefined>();
  const [msg, setMsg] = useState('');
  const [erros, setErros] = useState(0);
  const [feito, setFeito] = useState<null | boolean>(null);
  const cor = useMemo(() => (new Chess(ex.fen).turn() === 'w' ? 'white' : 'black') as 'white' | 'black', [ex.fen]);

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  function terminar() {
    const s = st.current;
    if (s.feito) return;
    s.feito = true;
    const ok = s.erros === 0 && !s.revelou;
    setFeito(ok); onFeito(ok);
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
      let m;
      try { m = game.current.move({ from, to, promotion: promo }); } catch { return; }
      // se o lance aceito não é o da solução (outro mate), a linha termina aqui
      const esperado = ex.solucao[s.passo];
      s.passo += 1; setFen(game.current.fen()); setLast([m.from, m.to]);
      if (m.san !== esperado && game.current.isCheckmate()) s.passo = ex.solucao.length;
      setMsg(s.passo >= ex.solucao.length ? 'Isso! Exercício resolvido.' : 'Isso! Continue.');
      vezDoAdversario();
      return;
    }
    s.erros += 1; setErros(s.erros);
    setFen(game.current.fen());
    const alvo = ex.solucao[s.passo];
    setMsg(s.erros >= 2 ? 'Quase. A seta mostra o lance: jogue-o para continuar.' : 'Não foi esse. Pense de novo: quais peças estão soltas, em xeque ou em mate?');
    if (s.erros >= 2) { try { const m = new Chess(game.current.fen()).move(alvo); setSeta([{ from: m.from, to: m.to }]); } catch { /* sem seta */ } }
  }
  function verSolucao() {
    const s = st.current;
    if (s.feito) return;
    s.revelou = true;
    const alvo = ex.solucao[s.passo];
    try { const m = new Chess(game.current.fen()).move(alvo); setSeta([{ from: m.from, to: m.to }]); } catch { /* sem seta */ }
    setMsg(`A solução é ${ex.solucao.join(' ')}. Jogue o lance indicado para ver o resto.`);
  }

  const minhaVez = feito === null && st.current.passo % 2 === 0;
  const dests = useMemo(() => (minhaVez ? legalDests(fen) : new Map<string, string[]>()), [fen, minhaVez]);
  const texto = feito !== null
    ? (feito ? 'Muito bem! Acertou de primeira.' : 'Resolvido, mas com ajuda. Esta posição vai para a sua revisão.')
    : msg || `Sua vez (${cor === 'white' ? 'brancas' : 'pretas'}). Tema: ${nomeTema(ex.tema)}.`;
  return (
    <div class="escola-lesson__body">
      <div class="escola-lesson__board">
        <div class="stats"><span>Exercício <strong>{numero}/{total}</strong></span><span>Erros: <strong>{erros}</strong></span></div>
        <Board fen={fen} orientation={cor} lastMove={last} arrows={seta} check={game.current.inCheck()} movable={minhaVez ? cor : undefined} dests={dests} onMove={onMove} label={`Exercício ${numero}: ${nomeTema(ex.tema)}`} />
      </div>
      <div class="escola-lesson__side">
        <div class="escola__coach"><CoachBubble text={texto} mood={feito === true ? 'feliz' : seta ? 'alerta' : 'neutro'} /><SpeakButton text={texto} /></div>
        <div class="actions">
          {feito !== null && <Button onClick={proximo}>{ultimo ? rotuloFim : 'Próximo exercício'}</Button>}
          {feito === null && <Button variant="secondary" onClick={verSolucao}>Ver solução</Button>}
          {onSair && <Button variant="ghost" onClick={onSair}>Sair</Button>}
        </div>
      </div>
    </div>
  );
}
