import { NIVEIS, TRILHAS, type NivelCurriculo } from '../../content/escola';
import { Card, Icone } from '../../ui';
import { contarDominadas, nivelAtual, nivelLiberado, planoDiario, proximaLicao, provaPassou, revisoesDeHoje, type MetodoEstado } from './escolaMetodoDados';
import { tarefaHoje } from './escolaHoje';
import { MapaTrilha } from './EscolaMapa';
import { loadFinaisEsc, progressoFinais } from './escolaFinaisDados';
import { kv } from './logic';
import { CALCULO } from '../../content/escola';
import { BauDiario, PainelMissoes } from '../jornada';
import { lerCurados } from '../../progress/erroPuzzles';
import { bauDisponivel, lerAlbum } from '../../progress/album';
import { diaDe, lerAula } from '../../progress/aulaHoje';
import { CARTAS_MESTRE } from '../../content/cartasMestre';
import EscolaEvolucao from './EscolaEvolucao';
import * as X from './EscolaExtras';

export const faixaNivel = (n: NivelCurriculo): string => (n.ate === null ? `rating ${n.de}+` : `rating ${n.de}–${n.ate}`);

/** 0 a 3 estrelas do nível: lições começadas, prova aprovada, prova com 90%+. */
export function estrelasNivel(e: MetodoEstado, n: NivelCurriculo): number {
  const prova = e.provas[String(n.n)];
  if (prova !== undefined && prova >= 90) return 3;
  if (provaPassou(e, n.n)) return 2;
  return n.licoes.some((l) => e.licoes[l.id] !== undefined) ? 1 : 0;
}

const Estrelas = ({ n }: { n: number }) => <span class="trail__stars" aria-hidden="true">{[1, 2, 3].map((i) => <Icone key={i} de={i <= n ? 'star-fill' : 'star'} size={14} />)}</span>;

/** Trilha visual dos 8 níveis (bloqueado/aberto/concluído + estrelas). Sempre navegável, para treino livre. */
export function TrilhaNiveis({ estado, onPick, href, detalhe }: { estado: MetodoEstado; onPick?: (n: number) => void; href?: (n: number) => string; detalhe?: boolean }) {
  const atual = nivelAtual(estado);
  return (
    <ol class="trail">
      {NIVEIS.map((n) => {
        const liberado = nivelLiberado(estado, n.n);
        const prova = estado.provas[String(n.n)];
        const feito = provaPassou(estado, n.n);
        const feitas = n.licoes.filter((l) => estado.licoes[l.id] !== undefined).length;
        const cls = `trail__node${feito ? ' trail__node--done' : liberado ? ' trail__node--open' : ' trail__node--locked'}${atual === n.n ? ' trail__node--now' : ''}`;
        const estadoTxt = feito ? 'concluído' : atual === n.n ? 'seu nível' : liberado ? 'aberto' : 'bloqueado';
        const label = `Nível ${n.n}, ${n.nome}, ${faixaNivel(n)}, ${estadoTxt}`;
        const body = (
          <>
            <span class="trail__disc" aria-hidden="true"><Icone de={feito ? 'check' : liberado ? n.peca : 'lock'} /></span>
            <span class="trail__n">Nível {n.n}</span>
            <span class="trail__nome">{n.nome}</span>
            <Estrelas n={estrelasNivel(estado, n)} />
            {detalhe && <span class="trail__det">{faixaNivel(n)} · {feitas}/{n.licoes.length} lições{prova !== undefined ? ` · prova ${Math.round(prova)}%` : ''}</span>}
          </>
        );
        return (
          <li key={n.id}>
            {onPick
              ? <button type="button" class={cls} aria-label={label} onClick={() => onPick(n.n)}>{body}</button>
              : <a class={cls} aria-label={label} href={href ? href(n.n) : '#'}>{body}</a>}
          </li>
        );
      })}
    </ol>
  );
}

const ICONE_TRILHA: Record<string, string> = { fundamentos: 'bricks', 'aberturas-brancas': 'king', 'aberturas-pretas': 'queen', gambitos: 'swords', estrategia: 'compass', armadilhas: 'trap' };

interface Props {
  estado: MetodoEstado;
  feitas: number;
  total: number;
  estrelas: number;
  contagem: Record<string, { ok: number; total: number; selo?: string; meta?: string }>;
  onBiblioteca(trilha?: string): void;
  onMetodo(sub?: string): void;
  onCurriculo(): void;
  onFinais(): void;
  onCalculo(): void;
  onAlbum?(): void;
}

export default function EscolaInicio({ estado, feitas, total, estrelas, contagem, onBiblioteca, onMetodo, onCurriculo, onFinais, onCalculo, onAlbum }: Props) {
  const atual = nivelAtual(estado);
  const nivel = NIVEIS.find((n) => n.n === atual) ?? NIVEIS[0];
  const prox = proximaLicao(estado);
  const feitasNivel = nivel.licoes.filter((l) => estado.licoes[l.id] !== undefined).length;
  const pct = nivel.licoes.length ? Math.round((feitasNivel / nivel.licoes.length) * 100) : 0;
  const seguinte = NIVEIS.find((n) => n.n === atual + 1);
  const plano = planoDiario(15, estado, Date.now()).slice(0, 3);
  const hrefContinuar = prox ? `#/train?aba=escola&sub=curriculo&nivel=${prox.nivel}&licao=${encodeURIComponent(prox.id)}` : `#/train?aba=escola&sub=curriculo&nivel=${nivel.n}`;
  const agora = Date.now();
  const hoje = tarefaHoje(estado, agora);
  const nRev = revisoesDeHoje(estado, agora);
  const fin = progressoFinais(loadFinaisEsc(kv()));
  const acaoHoje = () => {
    if (hoje.acao === 'revisao') onMetodo('revisao');
    else if (hoje.acao === 'prova') window.location.hash = `#/train?aba=escola&sub=curriculo&nivel=${hoje.nivel}&prova=1`;
    else if (hoje.acao === 'exercicios') window.location.hash = hrefContinuar;
    else onMetodo();
  };
  return (
    <>
      <section class="hoje" aria-labelledby="es-hoje">
        <h2 id="es-hoje" class="hoje__h">Hoje</h2>
        <p class="hoje__txt">{hoje.texto}</p>
        <button type="button" class="hoje__btn" onClick={acaoHoje}>{hoje.botao}</button>
      </section>
      <Card tone="accent">
        <div class="escola__hero">
          <div class="escola__hero-main">
            <div class="module__title">Escola do Clever Hans</div>
            <div class="escola__nivel-atual">Você está no nível {nivel.n} · {nivel.nome} <Icone de={nivel.peca} size={18} class="ico-inline" /></div>
            <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Progresso no nível ${nivel.n}: ${feitasNivel} de ${nivel.licoes.length} lições`}><i style={{ width: `${pct}%` }} /></div>
            <div class="module__sub">{feitasNivel}/{nivel.licoes.length} lições{seguinte ? ` · depois, a prova abre o nível ${seguinte.n} (${seguinte.nome})` : ' · último nível'}</div>
          </div>
          <div class="escola__score" aria-label={`${feitas} de ${total} lições da biblioteca concluídas, ${estrelas} estrelas`}>
            <strong>{feitas}/{total}</strong><span>lições</span>
            <span class="escola__stars-total"><Icone de="star-fill" size={14} class="ico-inline" /> {estrelas}</span>
          </div>
        </div>
        <X.Conquistas />
        <X.Rapidinha />
        <X.HoraRevisar />
        <X.Estilo />
        <X.MeuMotivo />
        <a class="escola__continuar" href={hrefContinuar}>Continuar{prox ? <small>{prox.titulo}</small> : null}</a>
      </Card>

      <BauDiario />
      <PainelMissoes />

      <section class="hub-sec" aria-labelledby="es-plano">
        <h2 id="es-plano" class="hub-sec__h">Plano de hoje</h2>
        <div class="card">
          <p class="escola__revisao"><strong>Revisão de hoje: {nRev} {nRev === 1 ? 'posição' : 'posições'}</strong>{contarDominadas(estado) > 0 ? ` · ${contarDominadas(estado)} dominada(s)` : ''}{lerCurados(kv()).length > 0 ? ` · ${lerCurados(kv()).length} erro(s) curado(s)` : ''}</p>
          <ol class="curr__plano">
            {plano.map((p, i) => <li key={i}><span>{p.titulo}</span><span class="muted">{p.minutos} min</span></li>)}
          </ol>
          <button type="button" class="escola__link" onClick={() => onMetodo()}>Abrir o plano completo →</button>
        </div>
      </section>

      <X.ResumoSemana />
      <X.FocoSemana />
      <X.MetaSemana />
      <X.FlashAbertura />
      <X.LembraIdeia />
      <EscolaEvolucao />
      <X.Caderno />
      <X.Calendario />

      <section class="hub-sec" aria-labelledby="es-curr">
        <h2 id="es-curr" class="hub-sec__h">Currículo (8 níveis)</h2>
        <p class="hub-sec__sub">Do primeiro lance a grande mestre. Passe cada prova para abrir o próximo nível.</p>
        <MapaTrilha estado={estado} href={(n) => `#/train?aba=escola&sub=curriculo&nivel=${n}`} />
        <button type="button" class="escola__link" onClick={onCurriculo}>Ver currículo completo →</button>
      </section>

      <section class="hub-sec" aria-labelledby="es-bib">
        <h2 id="es-bib" class="hub-sec__h">Biblioteca</h2>
        <ul class="hub-grid">
          {TRILHAS.map((t) => {
            const c = contagem[t.id] ?? { ok: 0, total: 0 };
            return (
              <li key={t.id}>
                <button type="button" class="tile" onClick={() => onBiblioteca(t.id)}>
                  <span class="tile__ico" aria-hidden="true"><Icone de={ICONE_TRILHA[t.id] ?? 'pawn'} /></span>
                  <span class="tile__t">{t.nome}{c.selo && c.selo !== 'nenhum' && <span class={`selo selo--${c.selo}`} aria-label={`selo ${c.selo}`}><Icone de="medal" size={12} /></span>}</span>
                  <span class="tile__s">{c.ok}/{c.total} lições{c.meta ? ` · ${c.meta}` : ''}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" class="tile" onClick={() => onBiblioteca()}>
              <span class="tile__ico" aria-hidden="true"><Icone de="books" /></span>
              <span class="tile__t">Biblioteca</span>
              <span class="tile__s">Todas as lições e busca</span>
            </button>
          </li>
        </ul>
      </section>

      <section class="hub-sec" aria-labelledby="es-met">
        <h2 id="es-met" class="hub-sec__h">Método e treinos</h2>
        <ul class="hub-grid">
          {[['repeat', 'Revisão', `Revisão de hoje: ${nRev}`], ['eye', 'Visualização', 'Veja e lembre'], ['trophy', 'Jogue como o mestre', 'Partidas famosas'], ['trend', 'Radar', 'Seus pontos fortes']].map(([ic, t, s]) => (
            <li key={t}>
              <button type="button" class="tile" onClick={() => onMetodo(t === 'Revisão' ? 'revisao' : undefined)}>
                <span class="tile__ico" aria-hidden="true"><Icone de={ic} /></span><span class="tile__t">{t}</span><span class="tile__s">{s}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" class="tile" onClick={onFinais}>
              <span class="tile__ico" aria-hidden="true"><Icone de="king" /></span><span class="tile__t">Finais essenciais</span><span class="tile__s">{fin.dominados}/{fin.total} dominados</span>
            </button>
          </li>
          {onAlbum && (
            <li>
              <button type="button" class="tile" onClick={onAlbum}>
                <span class="tile__ico" aria-hidden="true"><Icone de="gift" /></span><span class="tile__t">Álbum e baú</span><span class="tile__s">{bauDisponivel(lerAlbum(kv()), diaDe(new Date()), lerAula(kv(), new Date()).comemorou) ? 'Baú de hoje pronto!' : `${lerAlbum(kv()).mestre.length}/${CARTAS_MESTRE.length} cartas de mestre`}</span>
              </button>
            </li>
          )}
          <li>
            <button type="button" class="tile" onClick={onCalculo}>
              <span class="tile__ico" aria-hidden="true"><Icone de="eye" /></span><span class="tile__t">Cálculo</span><span class="tile__s">{CALCULO.length} lições de visualização</span>
            </button>
          </li>
        </ul>
      </section>
    </>
  );
}
