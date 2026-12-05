import { useEffect, useState } from 'preact/hooks';
import { useLocation } from '../../app/router';
import './train.css';
import PuzzlesTab from './PuzzlesTab';
import MistakesTab from './MistakesTab';
import LessonsTab from './LessonsTab';
import VisionTab from './VisionTab';

type Tab = 'puzzles' | 'erros' | 'licoes' | 'visao';
const TABS: { id: Tab; label: string }[] = [
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'erros', label: 'Meus erros' },
  { id: 'licoes', label: 'Lições' },
  { id: 'visao', label: 'Visão' },
];

export default function Screen() {
  const { query } = useLocation();
  const fromQuery = (TABS.find((t) => t.id === query.aba)?.id ?? 'puzzles') as Tab;
  const [tab, setTab] = useState<Tab>(fromQuery);
  useEffect(() => { setTab(fromQuery); }, [fromQuery, query.tema, query.id]);
  return (
    <div class="train">
      <h1 class="screen-title">Treinar</h1>
      <div class="tabs" role="tablist" aria-label="Tipo de treino">
        {TABS.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" class="tabs__tab" aria-selected={tab === t.id} aria-controls="train-panel" onClick={() => { setTab(t.id); history.replaceState(null, '', `#/train?aba=${t.id}`); }}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="train-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} class="stack">
        {tab === 'puzzles' && <PuzzlesTab key={`${query.tema ?? ''}|${query.id ?? ''}`} initialTheme={query.tema} puzzleId={query.id} challenge={query.desafio === '1'} />}
        {tab === 'erros' && <MistakesTab />}
        {tab === 'visao' && <VisionTab />}
        {tab === 'licoes' && <LessonsTab key={query.id ?? ''} lessonId={query.id} />}
      </div>
    </div>
  );
}
