// Cartões pequenos da nova Início: Missões (resumo do servidor) e o tabuleiro estático do Puzzle do dia.
import { useEffect, useState } from 'preact/hooks';
import { Icone } from '../../ui';
import { temConta } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';
import { missoesPermitidas } from '../../progress/jornadaServico';
import { getSettings } from '../../platform';
import { DEFAULT_PIECES } from '../../ui/collection';
import { casasDoFen, resumoMissoes } from './inicio';

/** Missões do dia em uma linha. Os dados vêm da carteira do servidor; sem conta, só o convite. */
export function MissoesMini() {
  const permitido = missoesPermitidas();
  const conta = temConta();
  const [r, setR] = useState<ReturnType<typeof resumoMissoes> | null>(null);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!permitido || !conta) return;
    let vivo = true;
    void atualizarCarteira().then((c) => { if (!vivo) return; if (c) setR(resumoMissoes(c.missoes)); else setOffline(true); });
    return () => { vivo = false; };
  }, [permitido, conta]);
  const texto = !permitido ? 'Hoje é dia de pausa'
    : !conta ? 'Entre na conta para ver'
    : r ? (r.total ? `${r.feitas} de ${r.total} hoje${r.resgatar ? ` · ${r.resgatar} para resgatar` : ''}` : 'Sem missões hoje')
    : offline ? 'Sem conexão agora' : 'Carregando…';
  return (
    <a class="card hn-mini" href="#/train?aba=escola">
      <span class="hn-mini__ico" aria-hidden="true"><Icone de="target" size={22} /></span>
      <span class="hn-mini__t">Missões</span>
      <span class="hn-mini__s">{texto}</span>
      {r && r.total > 0 && <span class="hn-barra hn-mini__barra" aria-hidden="true"><span style={{ width: `${Math.round((r.feitas / r.total) * 100)}%` }} /></span>}
    </a>
  );
}

/** Tabuleiro pequeno, só para ver (sem motor nem chessground): casas do tema e peças do conjunto escolhido. */
export function TabuleiroMini({ fen, lado, label }: { fen: string; lado: 'white' | 'black'; label: string }) {
  const pecas = getSettings().get().pecas || DEFAULT_PIECES;
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  return (
    <div class="hn-tab" role="img" aria-label={label}>
      {casasDoFen(fen, lado).map((c, i) => (
        <span key={i} class={c.escura ? 'hn-tab__c hn-tab__c--e' : 'hn-tab__c'}>
          {c.peca && <img src={`${base}pieces/${pecas}/${c.peca}.svg`} alt="" draggable={false} />}
        </span>
      ))}
    </div>
  );
}
