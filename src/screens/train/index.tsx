import { useEffect, useState } from 'preact/hooks';
import { useLocation } from '../../app/router';
import './train.css';
import PuzzlesTab from './PuzzlesTab';
import MistakesTab from './MistakesTab';
import LessonsTab from './LessonsTab';
import VisionTab from './VisionTab';
import FinaisTab from './FinaisTab';
import AberturasTab from './AberturasTab';
import EscolaTab from './EscolaTab';
import RushTab from './RushTab';
import ParecidasTab from './ParecidasTab';
import TiltAviso from './TiltAviso';
import DominioTab from './DominioTab';
import { BarraXp, JornadaFx } from '../jornada';

type Tab = 'escola' | 'puzzles' | 'corrida' | 'erros' | 'licoes' | 'visao' | 'finais' | 'aberturas' | 'seuserros' | 'parecidas' | 'dominio';
const TABS: { id: Tab; label: string }[] = [
  { id: 'escola', label: 'Escola' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'corrida', label: 'Corrida' },
  { id: 'erros', label: 'Meus erros' },
  { id: 'dominio', label: 'Domínio' },
  { id: 'licoes', label: 'Lições' },
  { id: 'visao', label: 'Visão' },
  { id: 'finais', label: 'Finais' },
  { id: 'aberturas', label: 'Aberturas' },
  { id: 'seuserros', label: 'Erros viram puzzles' },
  { id: 'parecidas', label: 'Parecidos' },
];

export default function Screen() {
  const { query } = useLocation();
  const fromQuery = (TABS.find((t) => t.id === query.aba)?.id ?? 'puzzles') as Tab;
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
        {tab === 'escola' && <EscolaTab key={query.id ?? ''} lessonId={query.id} />}
        {tab === 'puzzles' && <PuzzlesTab key={`${query.tema ?? ''}|${query.id ?? ''}`} initialTheme={query.tema} puzzleId={query.id} challenge={query.desafio === '1'} />}
        {tab === 'seuserros' && <PuzzlesTab key="seuserros" meusErros />}
        {tab === 'parecidas' && <ParecidasTab />}
        {tab === 'corrida' && <RushTab />}
        {tab === 'erros' && <MistakesTab />}
        {tab === 'dominio' && <DominioTab />}
        {tab === 'visao' && <VisionTab />}
        {tab === 'finais' && <FinaisTab />}
        {tab === 'aberturas' && <AberturasTab />}
        {tab === 'licoes' && <LessonsTab key={query.id ?? ''} lessonId={query.id} />}
      </div>
    </div>
  );
}
