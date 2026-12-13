import { useEffect, useMemo } from 'preact/hooks';
import { NIVEIS } from '../../content/escola';
import { Icone } from '../../ui';
import { faixaNivel, estrelasNivel } from './EscolaInicio';
import { faixaDoNivel } from '../../progress/caminho';
import { dominadasDoNivel, nivelAtual, nivelLiberado, provaPassou, type MetodoEstado } from './escolaMetodoDados';
import { lerVistos, MAPA_VISTO_KEY, novosConcluidos } from './escolaHoje';
import { kv } from './logic';
import { ProximaRecompensa } from '../jornada';

/** Mapa da trilha: caminho vertical de nós ligados por uma linha. Atual pulsa, concluído tem check, bloqueado tem cadeado. */
export function MapaTrilha({ estado, href }: { estado: MetodoEstado; href: (n: number) => string }) {
  const atual = nivelAtual(estado);
  const feitos = NIVEIS.filter((n) => provaPassou(estado, n.n)).map((n) => n.n);
  const novos = useMemo(() => novosConcluidos(feitos, lerVistos(kv().getItem(MAPA_VISTO_KEY))), []);
  useEffect(() => { if (novos.length) { try { kv().setItem(MAPA_VISTO_KEY, JSON.stringify(feitos)); } catch { /* sem armazenamento */ } } }, []);
  return (
    <>
    <ProximaRecompensa />
    <ol class="mapa" aria-label="Trilha dos 8 níveis">
      {NIVEIS.map((n, k) => {
        const feito = feitos.includes(n.n);
        const liberado = nivelLiberado(estado, n.n);
        const cls = feito ? 'done' : atual === n.n ? 'now' : liberado ? 'open' : 'locked';
        const feitas = n.licoes.filter((l) => estado.licoes[l.id] !== undefined).length;
        const dom = dominadasDoNivel(estado, n);
        const txt = feito ? 'concluído' : atual === n.n ? 'seu nível' : liberado ? 'aberto' : 'bloqueado';
        return (
          <li key={n.id} data-cen={n.n} class={`mapa__item mapa__item--${cls}${k % 2 ? ' mapa__item--dir' : ''}${novos.includes(n.n) ? ' mapa__item--novo' : ''}`}>
            <a class="mapa__no" href={href(n.n)} aria-label={`Faixa ${faixaDoNivel(n.n).nome}, nível ${n.n}, ${n.nome}, ${faixaNivel(n)}, ${txt}`} aria-current={atual === n.n ? 'step' : undefined}>
              <span class="mapa__disc" aria-hidden="true"><Icone de={feito ? 'check' : liberado ? n.peca : 'lock'} /></span>
              <span class="mapa__txt">
                <span class="mapa__n">Nível {n.n} · {txt}</span>
                <span class="mapa__nome"><span class="faixa-pill" style={{ '--faixa': faixaDoNivel(n.n).cor }} aria-hidden="true" /> {faixaDoNivel(n.n).nome}</span>
                <span class="mapa__det">{faixaNivel(n)} · {feitas}/{n.licoes.length} lições · {estrelasNivel(estado, n)}/3 estrelas{dom.total > 0 ? ` · ${dom.dominadas}/${dom.total} dominadas` : ''}</span>
              </span>
            </a>
          </li>
        );
      })}
    </ol>
    </>
  );
}
