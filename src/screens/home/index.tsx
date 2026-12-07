import { useEffect, useState } from 'preact/hooks';
import { buildTodayPlan, COACH_NAME, type TodayPlan } from '../../coach';
import { LESSONS } from '../../content/lessons';
import { themeName, type Puzzle } from '../../content/puzzles';
import { useLocation } from '../../app/router';
import { getProgress, getPuzzles } from '../../services';
import { dayKey } from '../../progress/habit';
import { Button, Card, CoachBubble, EmptyState, ProgressRing, Skeleton, Icone } from '../../ui';
import { loadMetodo, proximaLicao } from '../train/escolaMetodoDados';
import { kv } from '../train/logic';
import { LEVELS } from '../../chess/levels';
import { atualizarWidgetPuzzle } from '../../platform/widget';
import { dailyPuzzle, getSettings, greeting, loadSnapshot, planHref, SpeakButton, type Snapshot } from '../../platform';
import Onboarding from '../onboarding';
import { BarraXp, BauDiario, JornadaFx } from '../jornada';
import { ContadorMoedas } from '../loja/ContadorMoedas';
import { NewMedalToast } from '../profile/Achievements';
import { NovoTituloToast } from '../profile/Titulos';
import { REVISOES_REPARO } from '../../progress/habit';
import '../../ui/hub.css';
import './home.css';

interface Data { prox: { nivel: number; id: string; titulo: string } | null; snap: Snapshot; plan: TodayPlan | null; desafio: Puzzle | null; meta: number }

async function load(): Promise<Data> {
  const progress = getProgress();
  const snap = await loadSnapshot(progress);
  const meta = getSettings().get().metaMin;
  let plan: TodayPlan | null = null;
  let desafio: Puzzle | null = null;
  try {
    const puzzles = await getPuzzles();
    desafio = dailyPuzzle(puzzles, dayKey(new Date()));
    if (desafio) void atualizarWidgetPuzzle({ id: desafio.id, fen: desafio.fen }); // widget da tela inicial do Android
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
  let prox: Data['prox'] = null;
  try { prox = proximaLicao(loadMetodo(kv())); } catch { prox = null; }
  return { snap, plan, desafio, meta, prox };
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

/** Peças que sobem devagar no fundo: [glifo, posição x %, atraso s, duração s]. Decorativo. */
const FUNDO: [string, number, number, number][] = [
  ['♟', 6, 0, 22], ['♞', 22, 6, 26], ['♝', 38, 12, 24], ['♜', 55, 3, 28], ['♛', 71, 9, 25], ['♚', 88, 15, 30],
  ['♙', 14, 18, 27], ['♘', 47, 21, 23], ['♗', 80, 24, 29],
];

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

  const { snap, plan, desafio, meta, prox } = data;
  const g = greeting(new Date().getHours(), snap.streak, snap.profile.nome);
  const pct = Math.min(100, (snap.hojeMin / meta) * 100);
  const cumpriu = snap.hojeMin >= meta;

  return (
    <div class="stack home-vivo">
      <div class="home-fundo" aria-hidden="true">
        {FUNDO.map(([g, x, d, t], i) => <span key={i} style={{ '--x': `${x}%`, '--d': `${d}s`, '--t': `${t}s` }}>{g}</span>)}
      </div>
      <h1 class="sr-only">Início</h1>
      <NewMedalToast snap={snap} />
      <NovoTituloToast snap={snap} />
      <JornadaFx />
      <div class="home-head">
        <CoachBubble text={g.text} mood={g.mood} />
        <SpeakButton text={g.text} />
      </div>

      <div class="stack" style={{ gap: 'var(--s-2)' }}>
        <BarraXp compacta />
        <BauDiario />
        <CartaoReparo snap={snap} />
        <div class="lj-home"><ContadorMoedas class="lj-moedas--home" /></div>
      </div>

      <section class="hub-hero hero-vivo entra" style={{ '--i': 0 }} aria-labelledby="h-online">
        <span class="hero-aurora" aria-hidden="true"><i /><i /><i /></span>
        <span class="hero-tab" aria-hidden="true"><span class="hero-tab__peca">♞</span><span class="hero-tab__alvo" /></span>
        <div class="hub-hero__top">
          <span class="hub-hero__ico" aria-hidden="true"><Icone de="globe" /></span>
          <div>
            <h2 id="h-online" class="hub-hero__t">Jogar online</h2>
            <p class="hub-hero__s"><span class="vivo-dot" aria-hidden="true" /> Escolha um ritmo e entre na fila.</p>
          </div>
        </div>
        <div class="hub-hero__row" role="group" aria-label="Ritmo rápido">
          {([['1+0', '1', 'min', '1 min'], ['3+2', '3+2', '', '3 mais 2'], ['10+0', '10', 'min', '10 min'], ['1d', '1', 'dia', '1 dia por lance']] as const).map(([r, n, u, a]) => (
            <a key={r} class="hub-chip" href={`#/online?ritmo=${encodeURIComponent(r)}`} aria-label={`Partida online de ${a}`}>{n}{u && <small>&nbsp;{u}</small>}</a>
          ))}
          <a class="hub-chip hub-chip--mais" href="#/online" aria-label="Todos os ritmos, de 1 minuto a 3 dias">Mais<small>&nbsp;ritmos</small></a>
        </div>
        <div class="hub-hero__actions">
          <a class="hub-hero__btn hero-brilho" href="#/online">Jogar online</a>
          <a class="hub-hero__btn hub-hero__btn--alt" href="#/online">Desafiar amigo</a>
        </div>
      </section>

      <section class="hub-sec entra" style={{ '--i': 1 }} aria-labelledby="h-pc">
        <h2 id="h-pc" class="hub-sec__h">Jogar contra o computador</h2>
        <ul class="hub-grid">
          {LEVELS.map((l) => (
            <li key={l.id}><a class="tile" href={`#/play?nivel=${l.id}`}><span class="tile__ico" aria-hidden="true"><Icone de={['♙', '♘', '♗', '♖', '♕', '♔', '★', '♚'][l.id - 1] ?? '♟'} /></span><span class="tile__t">{l.nome}</span><span class="tile__s">Nível {l.id}</span></a></li>
          ))}
          <li><a class="tile" href="#/play"><span class="tile__ico" aria-hidden="true"><Icone de="bot" /></span><span class="tile__t">{COACH_NAME} e bots</span><span class="tile__s">Personagens e bots humanos</span></a></li>
        </ul>
      </section>

      <section class="hub-sec entra" style={{ '--i': 2 }} aria-labelledby="h-more">
        <h2 id="h-more" class="hub-sec__h">Mais formas de jogar</h2>
        <ul class="hub-grid">
          <li><a class="tile" href="#/analise-livre"><span class="tile__ico" aria-hidden="true"><Icone de="search" /></span><span class="tile__t">Análise livre</span><span class="tile__s">Tabuleiro para estudar</span></a></li>
          <li><a class="tile" href="#/play"><span class="tile__ico" aria-hidden="true"><Icone de="calendar" /></span><span class="tile__t">Partidas diárias</span><span class="tile__s">Um lance por dia</span></a></li>
          <li><a class="tile" href="#/play?opp=amigo"><span class="tile__ico" aria-hidden="true"><Icone de="people" /></span><span class="tile__t">Amigo no aparelho</span><span class="tile__s">Dois jogadores, um celular</span></a></li>
        </ul>
      </section>

      <section class="hub-sec entra" style={{ '--i': 3 }} aria-labelledby="h-treino">
        <h2 id="h-treino" class="hub-sec__h">Seu treino</h2>
        <div class="hub-stats">
          <Card href={prox ? `#/train?aba=escola&sub=curriculo&nivel=${prox.nivel}&licao=${encodeURIComponent(prox.id)}` : '#/train?aba=escola'}>
            <div class="shortcut"><span class="shortcut__k"><Icone de="graduation" size={16} class="ico-inline" /> Continuar lição</span><span class="shortcut__v">{prox ? prox.titulo : 'Abrir a Escola'}</span></div>
          </Card>
          {desafio ? (
            <Card href={`#/train?aba=puzzles&id=${encodeURIComponent(desafio.id)}&desafio=1`}>
              <div class="shortcut"><span class="shortcut__k"><Icone de="star-fill" size={16} class="ico-inline" /> Desafio do dia</span><span class="shortcut__v">Um puzzle novo por dia</span></div>
            </Card>
          ) : (
            <Card href="#/train?aba=puzzles">
              <div class="shortcut"><span class="shortcut__k"><Icone de="puzzle" size={16} class="ico-inline" /> Puzzles</span><span class="shortcut__v">Treine táticas</span></div>
            </Card>
          )}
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
              <ChipSequencia snap={snap} />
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

      </section>
    </div>
  );
}

/** Chama da sequência + congelamentos guardados (gelo) e quanto falta para o próximo. */
function ChipSequencia({ snap }: { snap: Snapshot }) {
  const e = snap.sequencia;
  if (snap.streak <= 0 && !e?.congelamentos) return null;
  const gelo = e?.congelamentos ?? 0;
  const dica = e ? (gelo > 0 ? `${gelo} ${gelo === 1 ? 'congelamento guardado' : 'congelamentos guardados'}: um dia sem treino não quebra a sequência.` : e.faltamParaCongelar > 0 ? `Mais ${e.faltamParaCongelar} ${e.faltamParaCongelar === 1 ? 'dia' : 'dias'} seguidos e você ganha um congelamento.` : '') : '';
  return (
    <span class="seq-linha">
      {snap.streak > 0 && <span class="streak-chip" aria-label={`${snap.streak} dias seguidos`}><Icone de="flame" size={16} class="ico-inline" /> {snap.streak} {snap.streak === 1 ? 'dia' : 'dias'}</span>}
      {gelo > 0 && <span class="streak-chip streak-chip--gelo" aria-label={`${gelo} ${gelo === 1 ? 'congelamento guardado' : 'congelamentos guardados'}`}><span aria-hidden="true">❄</span> {gelo}</span>}
      {dica && <small class="seq-dica">{dica}</small>}
    </span>
  );
}

/** Saída gentil: a sequência quebrou ontem, mas dá para reparar hoje revisando erros antigos (e aprendendo com eles). */
function CartaoReparo({ snap }: { snap: Snapshot }) {
  const e = snap.sequencia;
  if (!e?.reparavel) return null;
  const faltam = Math.max(0, REVISOES_REPARO - e.revisoesHoje);
  return (
    <Card>
      <p class="lesson__sub" style={{ margin: 0 }}>
        <strong>Ontem ficou sem treino.</strong> Revise {faltam} {faltam === 1 ? 'erro antigo' : 'erros antigos'} hoje e sua sequência de {e.sequenciaAntesDoReparo} {e.sequenciaAntesDoReparo === 1 ? 'dia' : 'dias'} volta.
      </p>
      <Button href="#/train?aba=erros">Revisar meus erros</Button>
    </Card>
  );
}
