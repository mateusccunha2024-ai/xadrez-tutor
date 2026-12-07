import { req } from '../api';
import { Aviso, Botao, Cartao, useCarga } from '../ui';

interface Coorte { semana: string; instalados: number; d1: number | null; d7: number | null; d30: number | null }
interface Resumo {
  banco: boolean;
  coortes: Coorte[];
  ultimos7: { ativosDia: number; sessoesPorAtivo: number | null; metaPorAtivo: number | null; mantidas: number; congeladas: number; reparadas: number; quebradas: number };
  vitoria: { faixas: Record<string, number>; medianaAte: string | null };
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
          {u && (
            <Cartao titulo="Últimos 7 dias">
              <ul>
                <li>Ativos por dia (média): <strong>{num(u.ativosDia)}</strong></li>
                <li>Sessões por ativo por dia: <strong>{num(u.sessoesPorAtivo)}</strong></li>
                <li>Dias com meta cumprida: <strong>{pct(u.metaPorAtivo)}</strong> dos dias ativos</li>
                <li>Sequências: {u.mantidas} mantidas, {u.congeladas} congeladas, {u.reparadas} reparadas, {u.quebradas} quebradas</li>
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
