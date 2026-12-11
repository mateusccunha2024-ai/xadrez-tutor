// Ciclos de retenção 2–11: cartões pequenos da Escola. A lógica fica em src/progress/ciclos.ts.
import { LICOES } from '../../content/escola';
import { loadEscola } from './escola';
import { kv } from './logic';
import * as C from '../../progress/ciclos';

/** Ciclo 2: lances aprendidos e marco de lições. */
export function Conquistas() {
  const prog = loadEscola(kv());
  const feitas = Object.keys(prog).length;
  const m = C.marcoLicoes(feitas);
  return (
    <p class="extras__linha" role="status">
      Você já conhece <strong>{C.lancesAprendidos(LICOES, prog)}</strong> lances das lições.
      {m.proximo ? ` Próximo marco: ${m.proximo} lições (faltam ${m.faltam}).` : ' Todos os marcos de lições alcançados!'}
    </p>
  );
}
