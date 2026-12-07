import { useState } from 'preact/hooks';
import { req } from '../api';
import { Aviso, Botao, Cartao, useCarga } from '../ui';

interface Linha { pos: number; id: string; apelido: string | null; pontos: number; dias: number; aparece: boolean }
interface Grupo { grupo: number; total: number; zonaQueda: number | null; linhas: Linha[] }
interface RespLigas {
  semana: string; sobem: number; descem: number; minParaDescer: number;
  divisoes: { div: number; nome: string; grupos: number; jogadores: number }[];
  div?: number; grupos: Grupo[];
}

const semanaBR = (s: string) => s.split('-').reverse().join('/');

/** Ligas semanais: quantos grupos e jogadores por divisão; cada grupo com zona de subida e de queda. */
export function Ligas() {
  const [div, setDiv] = useState<number | null>(null);
  const c = useCarga(() => req<RespLigas>('GET', div === null ? '/ligas' : `/ligas?div=${div}`), [div]);
  const d = c.dados;
  return (
    <div>
      <h1>Ligas</h1>
      <p class="mudo">Grupos de até 30 da mesma divisão. No fim da semana, os {d?.sobem ?? 7} primeiros sobem e os {d?.descem ?? 5} últimos descem (só em grupo com {d?.minParaDescer ?? 10} ou mais, e nunca no Peão). Para mexer em alguém, abra a ficha.</p>
      <Botao variante="sec" onClick={c.recarregar}>Atualizar</Botao>
      <Aviso erro={c.erro} />
      {c.carregando && <p class="mudo" role="status">Carregando…</p>}
      {d && (
        <Cartao titulo={`Semana de ${semanaBR(d.semana)}`} id="divs">
          <div class="rolagem"><table>
            <caption class="sr-only">Divisões nesta semana</caption>
            <thead><tr><th scope="col">Divisão</th><th scope="col">Grupos</th><th scope="col">Jogadores</th><th scope="col"><span class="sr-only">Ação</span></th></tr></thead>
            <tbody>{d.divisoes.map((x) => (
              <tr key={x.div} aria-current={div === x.div ? 'true' : undefined}>
                <th scope="row">{x.nome}</th><td>{x.grupos}</td><td>{x.jogadores}</td>
                <td>{x.grupos > 0 && <Botao variante="sec" rotulo={`Ver grupos de ${x.nome}`} onClick={() => setDiv(div === x.div ? null : x.div)}>{div === x.div ? 'Fechar' : 'Ver grupos'}</Botao>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Cartao>
      )}
      {d && div !== null && d.grupos.map((g) => (
        <Cartao key={g.grupo} titulo={`${d.divisoes[div]?.nome} · grupo ${g.grupo + 1} (${g.total})`} id={`g${g.grupo}`}>
          {g.zonaQueda === null && <p class="mudo">Ninguém cai neste grupo nesta semana.</p>}
          <div class="rolagem"><table>
            <caption class="sr-only">Classificação do grupo {g.grupo + 1}</caption>
            <thead><tr><th scope="col">#</th><th scope="col">Apelido</th><th scope="col">Pontos</th><th scope="col">Dias</th><th scope="col">Zona</th></tr></thead>
            <tbody>{g.linhas.map((l) => {
              const zona = l.pontos > 0 && l.pos <= d.sobem && div < d.divisoes.length - 1 ? 'sobe' : g.zonaQueda !== null && l.pontos > 0 && l.pos > g.zonaQueda ? 'desce' : '';
              return (
                <tr key={l.id}>
                  <td>{l.pos}</td>
                  <th scope="row"><a href={`#/usuarios/${l.id}`}>{l.apelido ?? '(saiu do ranking)'}</a>{!l.aparece && <span class="selo"> oculto</span>}</th>
                  <td>{l.pontos}</td><td>{l.dias}</td>
                  <td>{zona === 'sobe' ? <span class="selo selo--ok">sobe</span> : zona === 'desce' ? <span class="selo selo--perigo">desce</span> : '—'}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </Cartao>
      ))}
    </div>
  );
}
