import { useEffect, useState } from 'preact/hooks';
import { useLocation } from '../../app/router';
import './train.css';
import PuzzlesTab from './PuzzlesTab';
import MistakesTab from './MistakesTab';
import VisionTab from './VisionTab';
import EscolaTab from './EscolaTab';
import RushTab from './RushTab';
import ParecidasTab from './ParecidasTab';
import TiltAviso from './TiltAviso';
import DominioTab from './DominioTab';
import { BarraXp, JornadaFx } from '../jornada';

type Tab = 'escola' | 'puzzles' | 'corrida' | 'erros' | 'licoes' | 'visao' | 'finais' | 'aberturas' | 'seuserros' | 'parecidas' | 'dominio';
/** Abas visíveis (docs/ESTRATEGIA-ESCOLA.md, etapa 5). Os ids antigos continuam valendo nos links. */
const TABS: { id: Tab; label: string }[] = [
  { id: 'escola', label: 'Escola' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'corrida', label: 'Corrida' },
  { id: 'erros', label: 'Meus erros' },
  { id: 'visao', label: 'Visão' },
  { id: 'dominio', label: 'Domínio' },
];
const TODAS: Tab[] = ['escola', 'puzzles', 'corrida', 'erros', 'licoes', 'visao', 'finais', 'aberturas', 'seuserros', 'parecidas', 'dominio'];
/** Aba antiga → aba visível que a contém. */
const DENTRO: Partial<Record<Tab, Tab>> = { seuserros: 'erros', parecidas: 'erros', licoes: 'escola', finais: 'escola', aberturas: 'escola' };
type Erro = 'erros' | 'seuserros' | 'parecidas';
const ERROS: { id: Erro; nome: string }[] = [{ id: 'erros', nome: 'Revisar erros' }, { id: 'seuserros', nome: 'Erros viram puzzles' }, { id: 'parecidas', nome: 'Parecidos' }];

function MeusErros({ inicial }: { inicial: Erro }) {
  const [e, setE] = useState<Erro>(inicial);
  return (
    <>
      <div class="escola__subnav" role="group" aria-label="Tipo de revisão de erros">
        {ERROS.map((x) => <button key={x.id} type="button" class="chip" aria-pressed={e === x.id} onClick={() => setE(x.id)}>{x.nome}</button>)}
      </div>
      {e === 'erros' && <MistakesTab />}
      {e === 'seuserros' && <PuzzlesTab key="seuserros" meusErros />}
      {e === 'parecidas' && <ParecidasTab />}
    </>
  );
}

export default function Screen() {
  const { query } = useLocation();
  const pedido = (TODAS.find((t) => t === query.aba) ?? 'puzzles') as Tab;
  const fromQuery = DENTRO[pedido] ?? pedido;
  const [tab, setTab] = useState<Tab>(fromQuery);
  useEffect(() => { setTab(fromQuery); }, [fromQuery, query.tema, query.id]);
  // traz a aba ativa para a vista na faixa rolável (celular / texto grande)
  useEffect(() => { document.getElementById(`tab-${tab}`)?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [tab]);
  return (
    <div class="train">
      <h1 class="screen-title">Treinar</h1>
      <TiltAviso />
      <JornadaFx />
      <BarraXp compacta />
      <div class="tabs" role="tablist" aria-label="Tipo de treino">
        {TABS.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" class="tabs__tab" aria-selected={tab === t.id} aria-controls="train-panel" onClick={() => { setTab(t.id); history.replaceState(null, '', `#/train?aba=${t.id}`); }}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="train-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} class="stack">
        {tab === 'escola' && (pedido === 'licoes' || pedido === 'finais' || pedido === 'aberturas'
          ? <EscolaTab key={`${pedido}|${query.id ?? ''}`} subInicial={pedido === 'finais' ? 'finaismotor' : pedido} licoesId={pedido === 'licoes' ? query.id : undefined} />
          : <EscolaTab key={query.id ?? ''} lessonId={query.id} />)}
        {tab === 'puzzles' && <PuzzlesTab key={`${query.tema ?? ''}|${query.id ?? ''}`} initialTheme={query.tema} puzzleId={query.id} challenge={query.desafio === '1'} />}
        {tab === 'corrida' && <RushTab />}
        {tab === 'erros' && <MeusErros key={pedido} inicial={(pedido === 'seuserros' || pedido === 'parecidas' ? pedido : 'erros') as Erro} />}
        {tab === 'dominio' && <DominioTab />}
        {tab === 'visao' && <VisionTab />}
      </div>
    </div>
  );
}
