// Coleções com bônus: 3 prêmios por coleção histórica. O último dá a Moldura de Mestre, que só sai daqui.
import { Button, Icone } from '../../ui';
import { EXCLUSIVOS, exclusivoDe } from '../../../server/src/economia/skins';
import { COLECOES } from '../../../server/src/economia/historia';
import Amostra from './Amostra';
import { marcosTela, progressoColecao, totalColecao } from './conjuntos';

const fmt = (n: number) => n.toLocaleString('pt-BR');

export default function Conjuntos({ col, inventario, feitos, ocupado, emUso, onPegar, onUsar }: {
  col: string; inventario: readonly string[]; feitos: number; ocupado: boolean; emUso: boolean;
  onPegar: (ate: number) => void; onUsar: () => void;
}) {
  const c = COLECOES.find((x) => x.id === col);
  const exclusivo = EXCLUSIVOS.find((s) => s.id === exclusivoDe(col));
  if (!c || !exclusivo) return null;
  const tem = progressoColecao(col, inventario);
  const total = totalColecao(col);
  const marcos = marcosTela(col, inventario, feitos);
  const temExclusivo = inventario.includes(exclusivo.id);
  return (
    <section class="cl-conj" aria-labelledby={`cl-conj-${col}`}>
      <div class="cl-conj__topo">
        <div>
          <b id={`cl-conj-${col}`}>Prêmios da coleção {c.nome}</b>
          <small>Junte itens dessa coleção para ganhar Gold e uma moldura que não sai de baú.</small>
        </div>
        <span class="cl-conj__conta">{tem}<small> / {total}</small></span>
      </div>
      <div class="cl-conj__trilha" aria-hidden="true">
        <i style={{ width: `${Math.round((tem / Math.max(1, total)) * 100)}%` }} />
        {marcos.map((m) => <span key={m.n} class={`cl-conj__marca cl-conj__marca--${m.estado}`} style={{ left: `${(m.qtd / total) * 100}%` }} />)}
      </div>
      <ol class="cl-conj__lista">
        {marcos.map((m) => (
          <li key={m.n} class={`cl-conj__marco cl-conj__marco--${m.estado}`}>
            <span class="cl-conj__icone" aria-hidden="true"><Icone de={m.estado === 'pego' ? 'check' : m.exclusivo ? 'trophy' : 'star-fill'} size={18} /></span>
            <span class="cl-conj__texto">
              <b>{m.qtd === total ? 'Coleção completa' : `${m.qtd} itens`}</b>
              <small>{fmt(m.gold)} Gold{m.exclusivo ? ' e a Moldura de Mestre' : ''}</small>
            </span>
            {m.estado === 'pego' ? <span class="cl-conj__selo">Pego</span>
              : m.estado === 'pronto' ? <Button disabled={ocupado} onClick={() => onPegar(m.n)} aria-label={`Pegar o prêmio de ${m.qtd} itens da coleção ${c.nome}`}>Pegar</Button>
                : <span class="cl-conj__falta">Faltam {m.faltam}</span>}
          </li>
        ))}
      </ol>
      <div class={`cl-conj__exclusivo${temExclusivo ? ' cl-conj__exclusivo--meu' : ''}`}>
        <span class="cl-conj__arte"><Amostra s={exclusivo} size={72} />{!temExclusivo && <span class="cl-conj__cadeado" aria-hidden="true"><Icone de="lock" size={16} /></span>}</span>
        <span class="cl-conj__texto">
          <b>{exclusivo.nome}</b>
          <small>{temExclusivo ? 'É sua. Fica presa à conta: não vai para o Leilão.' : 'Só para quem completa a coleção.'}</small>
        </span>
        {temExclusivo && <Button variant="secondary" onClick={onUsar} aria-pressed={emUso}>{emUso ? 'Tirar' : 'Usar'}</Button>}
      </div>
    </section>
  );
}
