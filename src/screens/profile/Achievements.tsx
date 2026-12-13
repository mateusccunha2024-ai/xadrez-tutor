import { registrar } from '../../platform/sino';
import { lerDadosAdm, useDadosAdm } from '../../platform/contaProgresso';
import { useEffect, useState } from 'preact/hooks';
import { Card, ConquistaToast, Icone } from '../../ui';
import { evaluateMedals, statsFrom, takeNewMedals } from '../../platform/achievements';
import { kv } from '../train/logic';
import type { Snapshot } from '../../platform';

/** Grade de medalhas. Também avisa (Toast) as conquistas novas ainda não vistas. */
export default function Achievements({ snap, avisar = true }: { snap: Snapshot; avisar?: boolean }) {
  useDadosAdm(); // redesenha quando chegam conquistas dadas pela administração
  const dados = lerDadosAdm();
  const lista = evaluateMedals(statsFrom(snap, kv())).map((x) => (!x.ganha && dados.includes(`m:${x.medal.id}`) ? { ...x, ganha: true, atual: x.meta } : x));
  const ganhas = lista.filter((m) => m.ganha).length;
  return (
    <Card title={`Conquistas · ${ganhas}/${lista.length}`}>
      <ul class="medals" aria-label="Medalhas">
        {lista.map(({ medal, atual, meta, ganha }) => (
          <li key={medal.id} class={`medal${ganha ? ' medal--on' : ''}`}>
            <span class="medal__icon" aria-hidden="true"><Icone de={medal.icone} size={26} /></span>
            <span class="medal__name">{medal.nome}</span>
            <span class="medal__desc">{medal.descricao}</span>
            <span class="medal__prog">{ganha ? 'Conquistada' : `${atual}/${meta}`}</span>
          </li>
        ))}
      </ul>
      {avisar && <NewMedalToast snap={snap} />}
    </Card>
  );
}

/** Pílula "Conquista desbloqueada" uma única vez por medalha (guardadas em xt.medalhas). */
export function NewMedalToast({ snap }: { snap: Snapshot }) {
  const [novas, setNovas] = useState<{ nome: string; icone: string }[]>([]);
  useEffect(() => {
    const l = takeNewMedals(snap, kv());
    for (const m of l) registrar({ id: `medalha:${m.medal.id}`, titulo: 'Conquista desbloqueada', corpo: m.medal.nome, rota: '#/profile' });
    setNovas(l.map((m) => ({ nome: m.medal.nome, icone: m.medal.icone })));
  }, []);
  if (!novas.length) return null;
  const nome = novas.length > 2 ? `${novas.slice(0, 2).map((m) => m.nome).join(', ')} e mais ${novas.length - 2}` : novas.map((m) => m.nome).join(', ');
  return <ConquistaToast rotulo={novas.length > 1 ? 'Conquistas desbloqueadas' : 'Conquista desbloqueada'} nome={nome} icone={novas[0].icone} onFechar={() => setNovas([])} />;
}
