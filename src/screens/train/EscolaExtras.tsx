// Ciclos de retenção 2–11: cartões pequenos da Escola. A lógica fica em src/progress/ciclos.ts.
import { useState } from 'preact/hooks';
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

/** Ciclo 3: meta semanal de estrelas, escolhida pelo aluno. */
export function MetaSemana() {
  const [e, setE] = useState(() => C.lerSemana(kv(), new Date()));
  const pct = Math.min(100, Math.round((e.ganhas / e.meta) * 100));
  return (
    <section class="card" aria-labelledby="ex-sem">
      <h2 id="ex-sem" class="hub-sec__h">Meta da semana</h2>
      <p>{e.ganhas >= e.meta ? `Meta batida: ${e.ganhas} estrelas nesta semana!` : `${e.ganhas} de ${e.meta} estrelas nesta semana.`}</p>
      <div class="escola__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Meta da semana"><i style={{ width: `${pct}%` }} /></div>
      <div class="extras__chips" role="group" aria-label="Escolher a meta da semana">
        {C.METAS_SEMANA.map((m) => <button key={m} type="button" class="chip" aria-pressed={e.meta === m} onClick={() => setE(C.escolherMetaSemana(kv(), new Date(), m))}>{m} estrelas</button>)}
      </div>
    </section>
  );
}
