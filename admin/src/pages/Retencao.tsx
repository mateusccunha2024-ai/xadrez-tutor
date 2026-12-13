import { req } from '../api';
import { Aviso, Botao, Cartao, useCarga } from '../ui';

interface Coorte { semana: string; instalados: number; d1: number | null; d7: number | null; d30: number | null }
interface Resumo {
  banco: boolean;
  coortes: Coorte[];
  ultimos7: { ativosDia: number; sessoesPorAtivo: number | null; metaPorAtivo: number | null; mantidas: number; congeladas: number; reparadas: number; quebradas: number; progressao?: Record<string, number> };
  vitoria: { faixas: Record<string, number>; medianaAte: string | null };
  porDia?: Dia[];
}
interface Dia { dia: string; ativos: number; instalacoes: number; sessoes: number; d1: number | null }

const diaCurto = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7);

/** Barras verticais simples (SVG). `parte` desenha por cima, em cor forte, uma fração da barra. */
function Barras({ dias, valor, parte, rotulo, sufixo = '' }: { dias: Dia[]; valor(d: Dia): number | null; parte?(d: Dia): number; rotulo: string; sufixo?: string }) {
  const vals = dias.map(valor);
  const max = Math.max(1, ...vals.map((v) => v ?? 0));
  const L = 640, A = 140, larg = L / dias.length;
  return (
    <figure class="grafico">
      <svg viewBox={`0 0 ${L} ${A + 18}`} role="img" aria-label={rotulo}>
        {dias.map((d, i) => {
          const v = vals[i];
          const h = v === null ? 0 : (v / max) * A;
          const p = parte ? (Math.min(parte(d), v ?? 0) / max) * A : 0;
          return (
            <g key={d.dia}>
              <title>{`${diaCurto(d.dia)}: ${v === null ? 'ainda sem dado' : v.toLocaleString('pt-BR') + sufixo}${parte ? ` (${parte(d)} novos)` : ''}`}</title>
              {v === null ? <rect class="grafico__vazio" x={i * larg + 2} y={A - 2} width={larg - 4} height={2} />
                : <rect class="grafico__barra" x={i * larg + 2} y={A - h} width={larg - 4} height={h} />}
              {p > 0 && <rect class="grafico__parte" x={i * larg + 2} y={A - p} width={larg - 4} height={p} />}
              {i % 7 === 0 && <text class="grafico__eixo" x={i * larg + 2} y={A + 14}>{diaCurto(d.dia)}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption class="mudo">Máximo no período: {Math.max(0, ...vals.map((v) => v ?? 0)).toLocaleString('pt-BR')}{sufixo}. Passe o mouse numa barra para ver o dia.</figcaption>
    </figure>
  );
}

const pct = (v: number | null) => (v === null ? '—' : `${v.toLocaleString('pt-BR')}%`);
const num = (v: number | null) => (v === null ? '—' : v.toLocaleString('pt-BR'));
const semana = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const FAIXAS: [string, string][] = [['vit_1m', '< 1 min'], ['vit_2m', '1–2 min'], ['vit_5m', '2–5 min'], ['vit_15m', '5–15 min'], ['vit_60m', '15–60 min'], ['vit_mais', '> 1 h']];

/** Retenção (métricas anônimas, sem id): D1/D7/D30 por semana de instalação, sessões e tempo até a primeira vitória. */
export function Retencao() {
  const { dados, erro, carregando, recarregar } = useCarga(() => req<Resumo>('GET', '/metricas?semanas=8'), []);
  const u = dados?.ultimos7;
  return (
    <div>
      <h1>Retenção</h1>
      <p class="mudo">Contagens anônimas por dia, sem identificar ninguém. Uma coluna só aparece quando o dia já passou para toda a semana.</p>
      <Botao variante="sec" onClick={recarregar}>Atualizar</Botao>
      <Aviso erro={erro} />
      {carregando && <p class="mudo" role="status">Carregando…</p>}
      {dados && !dados.banco && <Aviso erro="O banco de métricas (D1) não está ligado ao servidor. Publique o servidor de novo para ligar." />}
      {dados && (
        <>
          <Cartao titulo="Retenção por semana de instalação">
            <div class="rolagem"><table>
              <caption class="sr-only">Retenção por coorte semanal</caption>
              <thead><tr><th scope="col">Semana</th><th scope="col">Instalações</th><th scope="col">D1</th><th scope="col">D7</th><th scope="col">D30</th></tr></thead>
              <tbody>{dados.coortes.map((c) => (
                <tr key={c.semana}><td>{semana(c.semana)}</td><td>{c.instalados}</td><td>{pct(c.d1)}</td><td>{pct(c.d7)}</td><td>{pct(c.d30)}</td></tr>
              ))}</tbody>
            </table></div>
            {dados.coortes.length === 0 && <p class="mudo">Ainda sem dados.</p>}
          </Cartao>
          {dados.porDia && dados.porDia.some((d) => d.ativos > 0) && (
            <>
              <Cartao titulo="Ativos por dia (últimos 28 dias)">
                <p class="mudo">Barra clara = aparelhos que abriram o app no dia; parte escura = instalações novas do dia.</p>
                <Barras dias={dados.porDia} valor={(d) => d.ativos} parte={(d) => d.instalacoes} rotulo="Ativos por dia, com instalações novas em destaque" />
              </Cartao>
              <Cartao titulo="D1 por dia de instalação">
                <p class="mudo">De quem instalou no dia, quantos % voltaram no dia seguinte.</p>
                <Barras dias={dados.porDia} valor={(d) => d.d1} rotulo="D1 por dia de instalação" sufixo="%" />
              </Cartao>
            </>
          )}
          {u && (
            <Cartao titulo="Últimos 7 dias">
              <ul>
                <li>Ativos por dia (média): <strong>{num(u.ativosDia)}</strong></li>
                <li>Sessões por ativo por dia: <strong>{num(u.sessoesPorAtivo)}</strong></li>
                <li>Dias com meta cumprida: <strong>{pct(u.metaPorAtivo)}</strong> dos dias ativos</li>
                <li>Sequências: {u.mantidas} mantidas, {u.congeladas} salvas pelo congelamento{u.reparadas ? `, ${u.reparadas} reparadas` : ''}, {u.quebradas} quebradas</li>
                {u.progressao && <li>Progressão: {u.progressao.selo ?? 0} selos, {u.progressao.desafio ?? 0} desafios vencidos, {u.progressao.bau ?? 0} baús abertos; pausa sugerida: {u.progressao.pausa_sim ?? 0} aceitas, {u.progressao.pausa_nao ?? 0} adiadas</li>}
                {u.progressao && <li>Escola: {u.progressao.continuar ?? 0} toques em Continuar, {u.progressao.sessao10 ?? 0} sessões de 10 min, {u.progressao.usar ?? 0} passos Usar, {u.progressao.exame ?? 0} exames de faixa, {u.progressao.diploma ?? 0} diplomas, {u.progressao.objetivo ?? 0} objetivos, {u.progressao.revisar_tema ?? 0} revisões de tema</li>}
              </ul>
            </Cartao>
          )}
          <Cartao titulo="Tempo até a primeira vitória">
            <p>Mediana: <strong>{dados.vitoria.medianaAte ?? '—'}</strong></p>
            <div class="rolagem"><table>
              <caption class="sr-only">Primeira vitória por faixa de tempo</caption>
              <thead><tr>{FAIXAS.map(([, r]) => <th key={r} scope="col">{r}</th>)}</tr></thead>
              <tbody><tr>{FAIXAS.map(([k]) => <td key={k}>{dados.vitoria.faixas[k] ?? 0}</td>)}</tr></tbody>
            </table></div>
          </Cartao>
        </>
      )}
    </div>
  );
}
