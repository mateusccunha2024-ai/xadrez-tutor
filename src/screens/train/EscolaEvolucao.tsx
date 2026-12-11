// Minha evolução (Fase P9): barras de estrelas dos últimos 6 meses e frase do professor.
import { TRILHAS } from '../../content/escola';
import { fraseEvolucao, gravarMes, mesDe } from '../../progress/evolucao';
import { loadDesafios, loadEscola, maestriaTrilha } from './escola';
import { LICOES } from '../../content/escola';
import { kv } from './logic';

export default function EscolaEvolucao() {
  const prog = loadEscola(kv());
  const des = loadDesafios(kv());
  const selos = TRILHAS.filter((t) => maestriaTrilha(prog, t.id, LICOES, des).selo !== 'nenhum').length;
  const lista = gravarMes(kv(), { mes: mesDe(new Date()), estrelas: Object.values(prog).reduce((a, b) => a + b, 0), licoes: Object.keys(prog).length, selos }).slice(-6);
  const max = Math.max(1, ...lista.map((f) => f.estrelas));
  return (
    <section class="hub-sec" aria-labelledby="es-evo">
      <h2 id="es-evo" class="hub-sec__h">Minha evolução</h2>
      <div class="card">
        <p>{fraseEvolucao(lista)}</p>
        <ol class="evo" aria-label="Estrelas por mês">
          {lista.map((f) => <li key={f.mes} class="evo__col"><span class="evo__bar" style={{ height: `${Math.round((f.estrelas / max) * 100)}%` }} /><span class="evo__n">{f.estrelas}</span><span class="evo__mes">{f.mes.slice(5)}/{f.mes.slice(2, 4)}</span></li>)}
        </ol>
        <p class="muted">{lista[lista.length - 1]?.licoes ?? 0} lições feitas · {selos} selo(s) de trilha</p>
      </div>
    </section>
  );
}
