import { useEffect, useState } from 'preact/hooks';
import { buildTodayPlan, COACH_NAME, type TodayPlan } from '../../coach';
import { LESSONS } from '../../content/lessons';
import { themeName, type Puzzle } from '../../content/puzzles';
import { useLocation } from '../../app/router';
import { getProgress, getPuzzles } from '../../services';
import { dayKey } from '../../progress/habit';
import { Button, Card, CoachBubble, EmptyState, ProgressRing, Skeleton } from '../../ui';
import { dailyPuzzle, getSettings, greeting, loadSnapshot, planHref, SpeakButton, type Snapshot } from '../../platform';
import Onboarding from '../onboarding';
import { NewMedalToast } from '../profile/Achievements';
import './home.css';

interface Data { snap: Snapshot; plan: TodayPlan | null; desafio: Puzzle | null; meta: number }

async function load(): Promise<Data> {
  const progress = getProgress();
  const snap = await loadSnapshot(progress);
  const meta = getSettings().get().metaMin;
  let plan: TodayPlan | null = null;
  let desafio: Puzzle | null = null;
  try {
    const puzzles = await getPuzzles();
    desafio = dailyPuzzle(puzzles, dayKey(new Date()));
    plan = await buildTodayPlan(
      progress,
      {
        puzzles,
        licoes: LESSONS.map((l) => ({ id: l.id, titulo: l.title })),
        licoesConcluidas: snap.licoesConcluidas,
        nomeTema: themeName,
      },
      Number(dayKey(new Date()).replace(/-/g, '')),
    );
  } catch {
    plan = null; // sem puzzles: a tela segue com atalhos
  }
  return { snap, plan, desafio, meta };
}

export default function Home() {
  const { path } = useLocation();
  const onboarded = getSettings().get().onboarded;
  const welcome = path === '/welcome';

  useEffect(() => {
    if (!onboarded && !welcome) window.location.replace('#/welcome');
  }, [onboarded, welcome]);

  if (welcome || !onboarded) return <Onboarding />;
  return <HomeScreen />;
}

function HomeScreen() {
  const [data, setData] = useState<Data | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let vivo = true;
    load().then((d) => vivo && setData(d)).catch(() => vivo && setErro(true));
    return () => { vivo = false; };
  }, []);

  if (erro) return <EmptyState title="Não deu para abrir o início" text="Tente recarregar o app." mood="alerta" />;
  if (!data) {
    return (
      <div class="stack" aria-busy="true">
        <Skeleton height="72px" label="Carregando" />
        <Skeleton height="220px" />
        <Skeleton height="90px" />
      </div>
    );
  }

  const { snap, plan, desafio, meta } = data;
  const g = greeting(new Date().getHours(), snap.streak, snap.profile.nome);
  const pct = Math.min(100, (snap.hojeMin / meta) * 100);
  const cumpriu = snap.hojeMin >= meta;

  return (
    <div class="stack">
      <h1 class="sr-only">Início</h1>
      <NewMedalToast snap={snap} />
      <div class="home-head">
        <CoachBubble text={g.text} mood={g.mood} />
        <SpeakButton text={g.text} />
      </div>

      <Card tone="accent">
        <div class="lesson">
          <div class="lesson__top">
            <ProgressRing value={pct} size={84} stroke={9} label={`Meta diária: ${Math.min(snap.hojeMin, meta)} de ${meta} minutos`}>
              <span style={{ fontSize: '0.95rem' }}>{Math.floor(Math.min(snap.hojeMin, meta))}/{meta}<br /><small style={{ fontWeight: 600 }}>min</small></span>
            </ProgressRing>
            <div class="lesson__top-text">
              <h2 class="lesson__h">Aula de hoje</h2>
              <p class="lesson__sub">
                {cumpriu ? 'Meta de hoje cumprida! Pode continuar se quiser.' : plan ? `${plan.minutosTotal} min no total · meta de ${meta} min` : `Meta de ${meta} min por dia`}
              </p>
              {snap.streak > 0 && <span class="streak-chip" aria-label={`${snap.streak} dias seguidos`}>🔥 {snap.streak} {snap.streak === 1 ? 'dia' : 'dias'}</span>}
            </div>
          </div>
          {plan ? (
            <>
              <p class="lesson__sub">{plan.fala}</p>
              <ol class="lesson__list" aria-label="Itens da aula de hoje">
                {plan.itens.map((it, i) => (
                  <li key={i}>
                    <a class="lesson__item" href={planHref(it)}>
                      <span class="lesson__num" aria-hidden="true">{i + 1}</span>
                      <span class="lesson__name">{it.titulo}</span>
                      <span class="lesson__min">{it.minutos} min</span>
                    </a>
                  </li>
                ))}
              </ol>
              <Button href={planHref(plan.itens[0])} size="lg" full>Começar a aula</Button>
            </>
          ) : (
            <Button href="#/train" size="lg" full>Ir treinar</Button>
          )}
        </div>
      </Card>

      <div class="shortcuts">
        <Card href="#/play">
          <div class="shortcut"><span class="shortcut__k">♞ Jogar</span><span class="shortcut__v">Partida contra o {COACH_NAME}</span></div>
        </Card>
        {desafio ? (
          <Card href={`#/train?aba=puzzles&id=${encodeURIComponent(desafio.id)}&desafio=1`}>
            <div class="shortcut"><span class="shortcut__k">★ Desafio do dia</span><span class="shortcut__v">Um puzzle novo por dia</span></div>
          </Card>
        ) : (
          <Card href="#/train?aba=puzzles">
            <div class="shortcut"><span class="shortcut__k">★ Puzzles</span><span class="shortcut__v">Treine táticas</span></div>
          </Card>
        )}
      </div>
    </div>
  );
}
