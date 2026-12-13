import { useState } from 'preact/hooks';
import { Card, Mascot } from '../../ui';
import { ACESSORIOS, ACESSORIOS_LOJA, ACESSORIOS_BAU, liberadosPorInventario, alternar, desbloqueados, gravarEquipados, lerEquipados, sanear, type Equipados } from '../../platform/acessorios';
import { evaluateMedals, statsFrom } from '../../platform/achievements';
import { kv } from '../train/logic';
import type { Snapshot } from '../../platform';
import { usePosse } from '../loja/usePosse';

/** Escolha de acessórios do Clever Hans (L3): liberados pelas conquistas. */
export default function Acessorios({ snap }: { snap: Snapshot }) {
  const ganhas = evaluateMedals(statsFrom(snap, kv())).filter((m) => m.ganha).map((m) => m.medal.id);
  const { inventario } = usePosse();
  const livres = [...desbloqueados(ganhas), ...liberadosPorInventario(inventario)];
  const [eq, setEq] = useState<Equipados>(() => sanear(lerEquipados(kv()), livres));
  function toggle(id: string) {
    const n = alternar(eq, id, livres);
    setEq(n); gravarEquipados(kv(), n);
  }
  return (
    <Card title={`Acessórios do Clever Hans · ${livres.length}/${ACESSORIOS.length + ACESSORIOS_LOJA.length + ACESSORIOS_BAU.length}`}>
      <div style={{ display: 'flex', justifyContent: 'center' }}><Mascot expression="feliz" size={96} acessorios={eq} decorative /></div>
      <ul class="medals" aria-label="Acessórios">
        {ACESSORIOS.map((a) => {
          const livre = livres.includes(a.id);
          const on = eq[a.slot] === a.id;
          return (
            <li key={a.id} class={`medal${livre ? ' medal--on' : ''}`}>
              <button type="button" class="chip" aria-pressed={on} disabled={!livre} onClick={() => toggle(a.id)}>{a.nome}</button>
              <span class="medal__desc">{livre ? (on ? 'Equipado' : 'Toque para usar') : `Bloqueado: ${a.dica}`}</span>
            </li>
          );
        })}
        {ACESSORIOS_LOJA.map((a) => {
          const livre = livres.includes(a.id);
          const on = eq[a.slot] === a.id;
          return (
            <li key={a.id} class={`medal${livre ? ' medal--on' : ''}`}>
              <button type="button" class="chip" aria-pressed={on} disabled={!livre} onClick={() => toggle(a.id)}>{a.nome}</button>
              <span class="medal__desc">{livre ? (on ? 'Equipado' : 'Toque para usar') : <>Bloqueado: vendido na <a href="#/loja">Loja</a> ({a.preco} moedas)</>}</span>
            </li>
          );
        })}
        {ACESSORIOS_BAU.map((a) => {
          const livre = livres.includes(a.id);
          const on = eq[a.slot] === a.id;
          return (
            <li key={a.id} class={`medal${livre ? ' medal--on' : ''}`}>
              <button type="button" class="chip" aria-pressed={on} disabled={!livre} onClick={() => toggle(a.id)}>{a.nome}</button>
              <span class="medal__desc">{livre ? (on ? 'Equipado' : 'Toque para usar') : <>Sai nos <a href="#/colecao">baús</a></>}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
