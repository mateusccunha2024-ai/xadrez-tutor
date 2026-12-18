// Gráfico pequeno do preço de um item no Leilão nos últimos 7 dias.
import type { MediaPreco } from '../../online/economia';
import { alturas, nomeDia, SETA_TENDENCIA, tendencia, TEXTO_TENDENCIA } from './precos';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Seta curta para o cartão do anúncio ("▲ subindo"). Sem dados suficientes, não mostra nada. */
export function SetaTendencia({ m }: { m?: MediaPreco }) {
  const t = tendencia(m?.dias);
  if (!t) return null;
  return <span class={`lj-tend lj-tend--${t}`} title={`Preço ${TEXTO_TENDENCIA[t]} esta semana`}><span aria-hidden="true">{SETA_TENDENCIA[t]}</span> {TEXTO_TENDENCIA[t]}</span>;
}

export default function HistoricoPreco({ m, preco }: { m: MediaPreco; preco?: number }) {
  const vezes = m.vendas === 1 ? '1 vez' : `${fmt(m.vendas)} vezes`;
  const t = tendencia(m.dias);
  const resumo = `Vendido ${vezes} nos últimos 7 dias, por ${fmt(m.media)} Gold em média${m.min !== undefined && m.max !== undefined && m.min !== m.max ? `, de ${fmt(m.min)} a ${fmt(m.max)}` : ''}${t ? `. Preço ${TEXTO_TENDENCIA[t]}` : ''}.`;
  if (!m.dias) return <p class="lj-nota">{resumo}</p>;
  const h = alturas(m.dias);
  const topo = Math.max(...m.dias.filter((x): x is number => x !== null));
  const linha = preco !== undefined && topo > 0 && preco <= topo * 1.5 ? Math.min(1, preco / topo) : null;
  return (
    <figure class="lj-precos" aria-label={resumo} role="img">
      <figcaption class="lj-precos__tit">Preço nos últimos 7 dias {t && <SetaTendencia m={m} />}</figcaption>
      <div class="lj-precos__barras" aria-hidden="true">
        {linha !== null && <i class="lj-precos__linha" style={{ bottom: `${linha * 100}%` }}><span>{fmt(preco!)}</span></i>}
        {h.map((a, i) => (
          <span key={i} class="lj-precos__col" title={m.dias![i] === null ? `${nomeDia(i)}: sem vendas` : `${nomeDia(i)}: ${fmt(m.dias![i]!)} Gold`}>
            {a === null ? <i class="lj-precos__vazio" /> : <i class="lj-precos__barra" style={{ height: `${a * 100}%`, ['--i' as string]: i }} />}
          </span>
        ))}
      </div>
      <div class="lj-precos__eixo" aria-hidden="true"><span>há 6 dias</span><span>hoje</span></div>
      <p class="lj-nota" aria-hidden="true">
        Média {fmt(m.media)} · {vezes}
        {m.min !== undefined && m.max !== undefined && m.min !== m.max && <> · de {fmt(m.min)} a {fmt(m.max)}</>}
      </p>
    </figure>
  );
}
