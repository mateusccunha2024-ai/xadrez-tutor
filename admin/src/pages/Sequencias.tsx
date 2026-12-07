import { req } from '../api';
import { Aviso, Botao, Cartao, useCarga } from '../ui';

interface DiaSeq { dia: string; mantidas: number; congeladas: number; quebradas: number }
interface Resp {
  banco: boolean;
  sequencias?: { porDia: DiaSeq[]; quebrasPorTamanho: Record<string, number>; totais: { mantidas: number; congeladas: number; quebradas: number } };
}
const TAMANHOS: [string, string][] = [['quebra_1', '1–2 dias'], ['quebra_3', '3–6 dias'], ['quebra_7', '7–29 dias'], ['quebra_30', '30+ dias']];
const pct = (a: number, total: number) => (total ? `${Math.round((1000 * a) / total) / 10}%`.replace('.', ',') : '—');
const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Barras empilhadas por dia: mantidas (claro), salvas pelo congelamento (médio), quebradas (vermelho). */
function Empilhado({ dias }: { dias: DiaSeq[] }) {
  const max = Math.max(1, ...dias.map((d) => d.mantidas + d.congeladas + d.quebradas));
  const L = 640, A = 140, w = L / dias.length;
  return (
    <figure class="grafico">
      <svg viewBox={`0 0 ${L} ${A + 18}`} role="img" aria-label="Sequências por dia: mantidas, salvas pelo congelamento e quebradas">
        {dias.map((d, i) => {
          const h = (n: number) => (n / max) * A;
          const hm = h(d.mantidas), hc = h(d.congeladas), hq = h(d.quebradas);
          return (
            <g key={d.dia}>
              <title>{`${diaCurto(d.dia)}: ${d.mantidas} mantidas, ${d.congeladas} salvas, ${d.quebradas} quebradas`}</title>
              <rect class="grafico__barra" x={i * w + 2} y={A - hm} width={w - 4} height={hm} />
              <rect class="grafico__parte" x={i * w + 2} y={A - hm - hc} width={w - 4} height={hc} />
              <rect class="grafico__perigo" x={i * w + 2} y={A - hm - hc - hq} width={w - 4} height={hq} />
              {i % 7 === 0 && <text class="grafico__eixo" x={i * w + 2} y={A + 14}>{diaCurto(d.dia)}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption class="mudo">Claro = mantidas · forte = salvas pelo congelamento · vermelho = quebradas. Passe o mouse numa barra para ver o dia.</figcaption>
    </figure>
  );
}

/** Saúde das sequências (anônimo): quanto o congelamento salva e onde as quebras doem mais. */
export function Sequencias() {
  const { dados, erro, carregando, recarregar } = useCarga(() => req<Resp>('GET', '/metricas?semanas=8'), []);
  const s = dados?.sequencias;
  const t = s?.totais;
  const fins = t ? t.congeladas + t.quebradas : 0;
  const q = s?.quebrasPorTamanho ?? {};
  const totalQ = Object.values(q).reduce((a, b) => a + b, 0);
  const longas = (q.quebra_7 ?? 0) + (q.quebra_30 ?? 0);
  return (
    <div>
      <h1>Sequências</h1>
      <p class="mudo">Últimos 28 dias, contagens anônimas. Cada dia é o dia que foi mantido, salvo ou perdido. O aparelho conta os dias quando o app é aberto de novo (mesmo depois de uma pausa de até 14 dias), então quem desistiu de vez não aparece aqui: veja D7 na Retenção.</p>
      <Botao variante="sec" onClick={recarregar}>Atualizar</Botao>
      <Aviso erro={erro} />
      {carregando && <p class="mudo" role="status">Carregando…</p>}
      {dados && !dados.banco && <Aviso erro="O banco de métricas (D1) não está ligado ao servidor." />}
      {t && (
        <>
          <Cartao titulo="Resumo">
            <ul>
              <li>Dias mantidos: <strong>{t.mantidas.toLocaleString('pt-BR')}</strong></li>
              <li>Dias sem estudo salvos pelo congelamento: <strong>{t.congeladas}</strong> ({pct(t.congeladas, fins)} dos dias perdidos)</li>
              <li>Sequências quebradas: <strong>{t.quebradas}</strong></li>
              <li>Taxa de quebra: <strong>{pct(t.quebradas, t.mantidas + t.congeladas + t.quebradas)}</strong> dos dias com sequência em jogo</li>
            </ul>
          </Cartao>
          {s.porDia.some((d) => d.mantidas + d.congeladas + d.quebradas > 0) && <Cartao titulo="Por dia"><Empilhado dias={s.porDia} /></Cartao>}
          <Cartao titulo="Quebras pelo tamanho da sequência perdida">
            <div class="rolagem"><table>
              <caption class="sr-only">Quebras por tamanho da sequência</caption>
              <thead><tr>{TAMANHOS.map(([, r]) => <th key={r} scope="col">{r}</th>)}</tr></thead>
              <tbody><tr>{TAMANHOS.map(([k]) => <td key={k}>{q[k] ?? 0} <small class="mudo">({pct(q[k] ?? 0, totalQ)})</small></td>)}</tr></tbody>
            </table></div>
            {totalQ > 0 && longas / totalQ >= 0.25 && (
              <p class="msg">Muitas quebras em sequências de 7+ dias ({pct(longas, totalQ)}). Perder uma sequência longa é o que mais desanima: vale testar 2 congelamentos por semana para quem passou de 7 dias, ou dar moedas de consolo em <a href="#/massa">Em massa</a>.</p>
            )}
          </Cartao>
        </>
      )}
    </div>
  );
}
