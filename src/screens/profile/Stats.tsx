import { useEffect, useState } from 'preact/hooks';
import { Card } from '../../ui';
import { getProgress } from '../../services';
import { themeName } from '../../content/puzzles';
import { ratingSeries, type Snapshot } from '../../platform';
import { averageAccuracy, byColor, byHour, byLevel, monthCompare, ratingChange, winRate, type Wdl } from '../../platform/stats';

function Linha({ nome, t }: { nome: string; t: Wdl }) {
  if (!t.n) return <div class="st-line"><div class="st-line__h"><span>{nome}</span><span class="pf-muted">sem partidas</span></div></div>;
  const pct = (x: number) => `${(x / t.n) * 100}%`;
  return (
    <div class="st-line">
      <div class="st-line__h"><span>{nome}</span><span class="pf-muted">{t.v}V {t.e}E {t.d}D · {winRate(t)}%</span></div>
      <div class="st-bar" role="img" aria-label={`${nome}: ${t.v} vitórias, ${t.e} empates, ${t.d} derrotas`}>
        <span class="st-w" style={{ width: pct(t.v) }} /><span class="st-d" style={{ width: pct(t.e) }} /><span class="st-l" style={{ width: pct(t.d) }} />
      </div>
    </div>
  );
}

function Delta({ a, b, suf = '' }: { a: number | null; b: number | null; suf?: string }) {
  if (a === null || b === null) return <>{a === null ? '—' : `${a}${suf}`}</>;
  const d = a - b;
  return <>{a}{suf} <span class="pf-muted">({d > 0 ? '+' : ''}{d}{suf})</span></>;
}

/** Estatísticas avançadas (só dados que já existem: partidas salvas e temas fracos). */
export default function Stats({ snap }: { snap: Snapshot }) {
  const [temas, setTemas] = useState<string[]>([]);
  useEffect(() => { getProgress().weakestThemes(5).then(setTemas).catch(() => setTemas([])); }, []);
  const games = snap.games;
  const bots = games.filter((g) => g.opponentRating > 0);
  if (!bots.length) {
    return <Card title="Estatísticas"><p class="pf-muted">Jogue algumas partidas contra os bots e as estatísticas aparecem aqui.</p></Card>;
  }
  const prec = averageAccuracy(games);
  const cor = byColor(games);
  const mes = monthCompare(games);
  const rc = ratingChange(ratingSeries(snap.profile.nivelInicial, games, snap.profile.criadoEm));
  return (
    <Card title="Estatísticas">
      <div class="stack" style={{ gap: 'var(--s-3)' }}>
        <div class="st-grid">
          <div class="pf-stat"><div class="pf-stat__v">{prec === null ? '—' : `${prec}%`}</div><div class="pf-stat__k">precisão média</div></div>
          <div class="pf-stat"><div class="pf-stat__v">{bots.length}</div><div class="pf-stat__k">partidas</div></div>
          <div class="pf-stat"><div class="pf-stat__v">{rc ? `${rc.delta > 0 ? '+' : ''}${rc.delta}` : '—'}</div><div class="pf-stat__k">rating desde o início</div></div>
        </div>
        <span class="pf-h">Por cor</span>
        <Linha nome="Brancas" t={cor.w} />
        <Linha nome="Pretas" t={cor.b} />
        <span class="pf-h">Por nível do adversário</span>
        {byLevel(games).map((x) => <Linha key={x.nome} nome={x.nome} t={x.t} />)}
        <span class="pf-h">Por horário do dia</span>
        {byHour(games).map((x) => <Linha key={x.nome} nome={x.nome} t={x.t} />)}
        <span class="pf-h">Este mês e o anterior</span>
        <div class="pf-row"><span>Partidas</span><b><Delta a={mes.atual.n} b={mes.anterior.n} /></b></div>
        <div class="pf-row"><span>Aproveitamento</span><b>{mes.atual.n ? <Delta a={mes.atual.taxa} b={mes.anterior.n ? mes.anterior.taxa : null} suf="%" /> : '—'}</b></div>
        <div class="pf-row"><span>Precisão</span><b><Delta a={mes.atual.precisao} b={mes.anterior.precisao} suf="%" /></b></div>
        <span class="pf-h">Erros mais comuns (por tema)</span>
        {temas.length
          ? <div class="pf-tags">{temas.map((t) => <a key={t} class="pf-tag" href={`#/train?aba=puzzles&tema=${encodeURIComponent(t)}`}>{themeName(t)}</a>)}</div>
          : <p class="pf-muted">Resolva puzzles para eu mostrar seus temas mais fracos.</p>}
      </div>
    </Card>
  );
}
