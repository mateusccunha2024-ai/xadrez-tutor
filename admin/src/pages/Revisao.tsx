import { req } from '../api';
import { Aviso, Botao, Cartao, dataHora, useCarga } from '../ui';

interface Marca { jogoId?: string; apelido?: string; cor?: string; sinais?: unknown; precisao?: number | null; [k: string]: unknown }
interface DenunciaPartida { de?: string; contra?: string; jogoId?: string | null; motivo?: string; data?: number }

export function Revisao() {
  const c = useCarga(() => req<{ marcacoes: (Marca | null)[]; denuncias: (DenunciaPartida | null)[] }>('GET', '/revisao'), []);
  const marcas = (c.dados?.marcacoes ?? []).filter((x): x is Marca => !!x);
  const dens = (c.dados?.denuncias ?? []).filter((x): x is DenunciaPartida => !!x);
  return (
    <div>
      <h1>Fair play</h1>
      <p class="mudo">Partidas marcadas pela análise de tempo de lance e denúncias de jogadores em partidas (até 100 de cada).</p>
      <Botao variante="sec" onClick={c.recarregar}>Atualizar</Botao>
      <Aviso erro={c.erro} />
      {c.carregando && <p class="mudo" role="status">Carregando…</p>}
      <Cartao titulo={`Marcações automáticas (${marcas.length})`} id="marcas">
        {marcas.length === 0 ? <p class="mudo">Nenhuma.</p> : (
          <div class="rolagem"><table>
            <caption class="sr-only">Marcações automáticas</caption>
            <thead><tr><th scope="col">Jogador</th><th scope="col">Cor</th><th scope="col">Partida</th><th scope="col">Sinais</th></tr></thead>
            <tbody>{marcas.map((m, i) => <tr key={i}><th scope="row">{m.apelido ?? '?'}</th><td>{m.cor === 'b' ? 'brancas' : m.cor === 'p' ? 'pretas' : '—'}</td><td><code>{m.jogoId ?? '—'}</code></td><td><code class="quebra">{JSON.stringify(m.sinais ?? {})}</code></td></tr>)}</tbody>
          </table></div>
        )}
      </Cartao>
      <Cartao titulo={`Denúncias em partidas (${dens.length})`} id="dens">
        {dens.length === 0 ? <p class="mudo">Nenhuma.</p> : (
          <div class="rolagem"><table>
            <caption class="sr-only">Denúncias em partidas</caption>
            <thead><tr><th scope="col">Quando</th><th scope="col">De</th><th scope="col">Contra</th><th scope="col">Motivo</th><th scope="col">Partida</th></tr></thead>
            <tbody>{dens.map((d, i) => <tr key={i}><td>{dataHora(d.data)}</td><td>{d.de}</td><th scope="row">{d.contra}</th><td>{d.motivo}</td><td><code>{d.jogoId ?? '—'}</code></td></tr>)}</tbody>
          </table></div>
        )}
      </Cartao>
    </div>
  );
}
