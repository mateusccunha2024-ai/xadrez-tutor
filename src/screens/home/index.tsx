import { useEffect, useState } from 'preact/hooks';
import { buildTodayPlan, COACH_NAME, type TodayPlan } from '../../coach';
import { LESSONS } from '../../content/lessons';
import { themeName, type Puzzle } from '../../content/puzzles';
import { useLocation } from '../../app/router';
import { getProgress, getPuzzles } from '../../services';
import { dayKey, semanaSequencia, type DiaSemana } from '../../progress/habit';
import { lerJornada } from '../../progress/jornadaServico';
import { Button, Card, CoachBubble, EmptyState, ProgressRing, Skeleton, Icone } from '../../ui';
import { loadMetodo, proximaLicao } from '../train/escolaMetodoDados';
import { kv } from '../train/logic';
import { LEVELS } from '../../chess/levels';
import { atualizarWidgetPuzzle } from '../../platform/widget';
import { Sino } from '../../ui/Sino';
import { dailyPuzzle, getSettings, greeting, loadSnapshot, planHref, SpeakButton, type Snapshot } from '../../platform';
import Onboarding from '../onboarding';
import { BarraXp, BauDiario, JornadaFx } from '../jornada';
import { ContadorMoedas } from '../loja/ContadorMoedas';
import { LigaMini } from '../rankings/LigaMini';
import { NewMedalToast } from '../profile/Achievements';
import { NovoTituloToast } from '../profile/Titulos';
import { dispararConfete } from '../../ui/Confete';
import { diaFechado, feitosDe, lerAula, marcarComemorou, previaAmanha, type AulaEstado, type TipoAula } from '../../progress/aulaHoje';
import { DiaFechado } from './DiaFechado';
import { SemanaSequencia } from './SemanaSequencia';
import '../../ui/hub.css';
import './home.css';

interface Data { prox: { nivel: number; id: string; titulo: string } | null; snap: Snapshot; plan: TodayPlan | null; desafio: Puzzle | null; meta: number; vencimentos: number[]; semana: DiaSemana[] }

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
  let vencimentos: number[] = [];
  try { vencimentos = (await progress.allTraining()).map((t) => t.due); } catch { vencimentos = []; }
  let semana: DiaSemana[] = [];
  try { const h = await progress.habitDays(); semana = semanaSequencia(h.days, new Date(), h.goal); } catch { semana = []; }
  return { snap, plan, desafio, meta, prox, vencimentos, semana };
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
  const [aula, setAula] = useState<AulaEstado>(() => lerAula(kv(), new Date()));

  useEffect(() => {
    const ler = () => setAula(lerAula(kv(), new Date()));
    window.addEventListener('xt:aula', ler);
    window.addEventListener('focus', ler);
    return () => { window.removeEventListener('xt:aula', ler); window.removeEventListener('focus', ler); };
  }, []);

  // Fechou o dia: comemora uma vez com tela cheia + confete (ambos respeitam "reduzir movimento").
  const pedidos: TipoAula[] = data?.plan ? data.plan.itens.map((i) => i.tipo) : [];
  const fechado = diaFechado(aula, pedidos);
  const [celebrar, setCelebrar] = useState(false);
  useEffect(() => {
    if (fechado && !aula.comemorou) { dispararConfete(); marcarComemorou(kv(), new Date()); setAula((a) => ({ ...a, comemorou: true })); setCelebrar(true); }
  }, [fechado, aula.comemorou]);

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

  const { snap, plan, desafio, meta, prox, vencimentos, semana } = data;
  const feitos = feitosDe(aula, pedidos);
  const proximo = plan?.itens.find((i) => !aula.feitos.includes(i.tipo)) ?? plan?.itens[0];
  const g = greeting(new Date().getHours(), snap.streak, snap.profile.nome);
  const pct = Math.min(100, (snap.hojeMin / meta) * 100);
  const cumpriu = snap.hojeMin >= meta;
  const jornada = lerJornada();
  const xpHoje = jornada.dia === dayKey(new Date()) ? jornada.xpHoje : 0;

  return (
    <div class="stack home-vivo">
      <div class="home-fundo" aria-hidden="true">
        {FUNDO.map(([g, x, d, t], i) => <span key={i} style={{ '--x': `${x}%`, '--d': `${d}s`, '--t': `${t}s` }}>{g}</span>)}
      </div>
      <h1 class="sr-only">Início</h1>
      <NewMedalToast snap={snap} />
      <NovoTituloToast snap={snap} />
      <JornadaFx />
      <div class="home-head home-head--compacto">
        <CoachBubble text={g.text} mood={g.mood} />
        <SpeakButton text={g.text} />
        <Sino />
      </div>

      <section class="card card--accent hoje entra" style={{ '--i': 0 }} aria-labelledby="h-hoje">
        <div class="lesson">
          <div class="hoje__top">
            <ProgressRing value={pct} size={120} stroke={12} label={`Meta diária: ${Math.min(snap.hojeMin, meta)} de ${meta} minutos`}>
              <span class="hoje__ring-n">{Math.floor(Math.min(snap.hojeMin, meta))}/{meta}</span>
              <small class="hoje__ring-u">min hoje</small>
            </ProgressRing>
            <div class={`hoje__chama${snap.streak > 0 ? '' : ' hoje__chama--zero'}`} aria-label={`${snap.streak} ${snap.streak === 1 ? 'dia seguido' : 'dias seguidos'}`} role="img">
              <span class="hoje__chama-ico" aria-hidden="true">{snap.streak > 0 && [0, 1, 2, 3].map((i) => <i key={i} class="hoje__brasa" />)}<Icone de="flame" size={36} /></span>
              <span class="hoje__chama-n" aria-hidden="true">{snap.streak}</span>
              <span class="hoje__chama-t" aria-hidden="true">{snap.streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>
            </div>
          </div>
          <SemanaSequencia dias={semana} />
          <div>
            <h2 id="h-hoje" class="lesson__h">Aula de hoje</h2>
            <p class="lesson__sub">
              {cumpriu ? 'Meta de hoje cumprida! Pode continuar se quiser.' : plan ? `${plan.minutosTotal} min no total · meta de ${meta} min` : `Meta de ${meta} min por dia`}
            </p>
          </div>
          {plan ? (
            <>
              {fechado ? (
                <div class="aula-fechada" role="status">
                  <strong>Dia fechado!</strong> Você fez a aula inteira.
                  <span class="aula-fechada__previa">{previaAmanha(vencimentos, new Date())}</span>
                </div>
              ) : (
                <p class="lesson__sub">{feitos > 0 ? `${feitos} de ${pedidos.length} feitos. Falta pouco para fechar o dia.` : plan.fala}</p>
              )}
              <ol class="lesson__list" aria-label="Itens da aula de hoje">
                {plan.itens.map((it, i) => (
                  <li key={i}>
                    <a class={`lesson__item${aula.feitos.includes(it.tipo) ? ' lesson__item--feito' : ''}`} href={planHref(it)}>
                      <span class="lesson__num" aria-hidden="true">{aula.feitos.includes(it.tipo) ? '✓' : i + 1}</span>
                      <span class="lesson__name">{it.titulo}{aula.feitos.includes(it.tipo) && <span class="sr-only"> (feito)</span>}</span>
                      <span class="lesson__min">{it.tipo === 'puzzles' && !aula.feitos.includes('puzzles') && aula.puzzles > 0 ? `${aula.puzzles}/3` : `${it.minutos} min`}</span>
                    </a>
                  </li>
                ))}
              </ol>
              {fechado
                ? <Button href="#/train" size="lg" full variant="secondary">Treinar mais</Button>
                : <Button href={planHref(proximo ?? plan.itens[0])} size="lg" full>{feitos > 0 ? 'Continuar a aula' : 'Começar a aula'}</Button>}
            </>
          ) : (
            <Button href="#/train" size="lg" full>Ir treinar</Button>
          )}
        </div>
      </section>

      <div class="home-extras entra" style={{ '--i': 1 }}>
        <BarraXp compacta />
        <div class="home-extras__linha">
          <BauDiario />
          <div class="lj-home"><ContadorMoedas class="lj-moedas--home" /></div>
        </div>
        <LigaMini />
      </div>

      <section class="hub-sec entra" style={{ '--i': 2 }} aria-labelledby="h-treino">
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
      </section>

      <section class="hub-hero hero-vivo entra" style={{ '--i': 3 }} aria-labelledby="h-online">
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

      <section class="hub-sec entra" style={{ '--i': 4 }} aria-labelledby="h-pc">
        <h2 id="h-pc" class="hub-sec__h">Jogar contra o computador</h2>
        <ul class="niveis" aria-label="Níveis do computador (deslize para ver mais)">
          {LEVELS.map((l) => (
            <li key={l.id}><a class="tile tile--mini" href={`#/play?nivel=${l.id}`}><span class="tile__ico" aria-hidden="true"><Icone de={['♙', '♘', '♗', '♖', '♕', '♔', '★', '♚'][l.id - 1] ?? '♟'} /></span><span class="tile__t">{l.nome}</span><span class="tile__s">Nível {l.id}</span></a></li>
          ))}
          <li><a class="tile tile--mini" href="#/play"><span class="tile__ico" aria-hidden="true"><Icone de="bot" /></span><span class="tile__t">{COACH_NAME} e bots</span><span class="tile__s">Personagens</span></a></li>
        </ul>
      </section>

      <section class="hub-sec entra" style={{ '--i': 5 }} aria-labelledby="h-more">
        <h2 id="h-more" class="hub-sec__h">Mais formas de jogar</h2>
        <ul class="hub-grid">
          <li><a class="tile" href="#/analise-livre"><span class="tile__ico" aria-hidden="true"><Icone de="search" /></span><span class="tile__t">Análise livre</span><span class="tile__s">Tabuleiro para estudar</span></a></li>
          <li><a class="tile" href="#/bots"><span class="tile__ico" aria-hidden="true"><Icone de="trophy" /></span><span class="tile__t">Liga de Bots</span><span class="tile__s">100 bots, do iniciante ao impossível</span></a></li>
          <li><a class="tile" href="#/play"><span class="tile__ico" aria-hidden="true"><Icone de="calendar" /></span><span class="tile__t">Partidas diárias</span><span class="tile__s">Um lance por dia</span></a></li>
          <li><a class="tile" href="#/play?opp=amigo"><span class="tile__ico" aria-hidden="true"><Icone de="people" /></span><span class="tile__t">Amigo no aparelho</span><span class="tile__s">Dois jogadores, um celular</span></a></li>
        </ul>
      </section>

      {celebrar && (
        <DiaFechado
          sequencia={snap.streak}
          faltaMin={cumpriu ? 0 : Math.ceil(meta - snap.hojeMin)}
          xpHoje={xpHoje}
          previa={previaAmanha(vencimentos, new Date())}
          onClose={() => setCelebrar(false)}
        />
      )}
    </div>
  );
}
