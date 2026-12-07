import { lerDadosAdm, sincronizarConta, useDadosAdm } from '../../platform/contaProgresso';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Button, Card, ConquistaToast, Icone } from '../../ui';
import { avaliarTitulos, TITULOS_ADM, TITULOS_BOTS, lerEquipado, novosTitulos, RARIDADE_NOME, salvarEquipado, tituloPorId, type StatusTitulo } from '../../progress/titulos';
import { statsTitulos } from '../../progress/titulosStats';
import { kv } from '../train/logic';
import { api, lerConta } from '../../online/api';
import type { Snapshot } from '../../platform';
import './titulos.css';

/** Manda o título equipado ao servidor (o adversário vê na partida online). Melhor esforço. */
export function sincronizarTitulo(id: string | null = lerEquipado()): void {
  const c = lerConta();
  if (c) void api.titulo(c.token, id).catch(() => {});
}

export function statusTitulos(snap: Snapshot): StatusTitulo[] {
  const dados = lerDadosAdm();
  const exclusivos = TITULOS_ADM.filter((t) => dados.includes(`t:${t.id}`)).map((t): StatusTitulo => ({ t, atual: 1, meta: 1, ganho: true }));
  const stats = statsTitulos(snap, kv(), lerConta()?.rating ?? 0);
  const bots = TITULOS_BOTS.map((t): StatusTitulo => { const [a, m] = t.prog(stats); return { t, atual: a, meta: m, ganho: a >= m }; });
  return [...exclusivos, ...bots, ...avaliarTitulos(stats).map((x) => (!x.ganho && dados.includes(`t:${x.t.id}`) ? { ...x, ganho: true, atual: x.meta } : x))];
}

/** Etiqueta do título (no cartão do jogador e no Perfil). */
export function SeloTitulo({ id }: { id?: string | null }) {
  const t = tituloPorId(id);
  if (!t) return null;
  return <span class={`tt-selo tt--${t.raridade}`} title={`${t.nome} · ${RARIDADE_NOME[t.raridade]}`}><span aria-hidden="true"><Icone de={t.icone} size={14} class="ico-inline" /></span>{t.nome}</span>;
}

type Filtro = 'todos' | 'ganhos' | 'faltam' | 'presentes' | 'bots';

/** Perfil: os títulos de mérito (com progresso), os presentes exclusivos do ADM numa aba à parte, raridade e o botão Equipar. */
export default function Titulos({ snap }: { snap: Snapshot }) {
  const chegou = useDadosAdm();
  useEffect(() => { void sincronizarConta(); }, []);
  const todos = useMemo(() => statusTitulos(snap), [snap, chegou]);
  const presentes = todos.filter((x) => x.t.grupo === 'ADM');
  const bots = todos.filter((x) => x.t.grupo === 'Bots');
  const lista = todos.filter((x) => x.t.grupo !== 'ADM' && x.t.grupo !== 'Bots');
  const [eq, setEq] = useState(lerEquipado);
  const [filtro, setFiltro] = useState<Filtro>('ganhos');
  const [aberto, setAberto] = useState(false);
  const ganhos = lista.filter((x) => x.ganho).length;
  const vis = filtro === 'presentes' ? presentes : filtro === 'bots' ? bots : lista.filter((x) => filtro === 'todos' || (filtro === 'ganhos' ? x.ganho : !x.ganho));
  const mostrar = aberto ? vis : vis.slice(0, 8);
  function equipar(id: string | null) { salvarEquipado(id); setEq(id); sincronizarTitulo(id); }
  return (
    <Card title={`Títulos · ${ganhos}/${lista.length}`}>
      <div class="tt-eq">
        <span class="tt-eq__k">Seu título</span>
        {eq ? <SeloTitulo id={eq} /> : <span class="tt-eq__vazio">Nenhum equipado</span>}
        {eq && <Button size="sm" variant="ghost" aria-label="Tirar título equipado" onClick={() => equipar(null)}>Tirar</Button>}
      </div>
      <p class="tt-dica">O título equipado aparece embaixo do seu nome nas partidas online. Ganhe títulos na Escola, nos puzzles e vencendo os bots e o Stockfish.</p>
      <div class="tt-filtros" role="group" aria-label="Filtrar títulos">
        {(['ganhos', 'faltam', 'todos', 'bots', 'presentes'] as Filtro[]).map((f) => (
          <button key={f} type="button" aria-pressed={filtro === f} class={`tt-f${filtro === f ? ' tt-f--on' : ''}`} onClick={() => setFiltro(f)}>
            {f === 'ganhos' ? `Ganhos (${ganhos})` : f === 'faltam' ? `A ganhar (${lista.length - ganhos})` : f === 'todos' ? 'Todos' : f === 'bots' ? <><Icone de="bot" size={16} class="ico-inline" />Bots ({bots.filter((x) => x.ganho).length}/{bots.length})</> : <><Icone de="gift" size={16} class="ico-inline" />Presentes ({presentes.length})</>}
          </button>
        ))}
      </div>
      {vis.length === 0 && <p class="tt-dica">{filtro === 'presentes' ? 'Nenhum presente ainda. Os títulos exclusivos (Primeira Dama e Tirano) só a administração dá.' : filtro === 'ganhos' ? 'Ainda nenhum. Comece pela Escola: passar na prova do nível Peão já dá o Peão de Ouro!' : 'Você ganhou todos!'}</p>}
      <ul class="tt-lista">
        {mostrar.map(({ t, atual, meta, ganho }) => (
          <li key={t.id} class={`tt-item tt--${t.raridade}${ganho ? ' tt-item--on' : ''}`}>
            <span class="tt-item__ico" aria-hidden="true"><Icone de={t.icone} size={22} /></span>
            <span class="tt-item__txt">
              <b>{t.nome}</b>
              <small>{RARIDADE_NOME[t.raridade]} · {t.grupo === 'ADM' ? 'Presente da administração' : t.grupo}</small>
              <small class="tt-item__como">{t.como}</small>
              {!ganho && meta > 1 && <span class="tt-barra" role="progressbar" aria-valuemin={0} aria-valuenow={atual} aria-valuemax={meta} aria-label={`${atual} de ${meta}`}><i style={{ width: `${(atual / meta) * 100}%` }} /></span>}
            </span>
            {ganho ? (eq === t.id ? <span class="tt-usando">Equipado</span> : <Button size="sm" aria-label={`Equipar ${t.nome}`} onClick={() => equipar(t.id)}>Equipar</Button>)
              : <span class="tt-prog">{meta > 1 ? `${atual}/${meta}` : <Icone de="lock" size={16} />}</span>}
          </li>
        ))}
      </ul>
      {vis.length > 8 && <Button size="sm" variant="ghost" full onClick={() => setAberto(!aberto)}>{aberto ? 'Mostrar menos' : `Ver todos (${vis.length})`}</Button>}
    </Card>
  );
}

/** Pílula "Título desbloqueado" uma vez por título (Início e Perfil). */
export function NovoTituloToast({ snap }: { snap: Snapshot }) {
  const [novos] = useState(() => { try { return novosTitulos(statusTitulos(snap)); } catch { return []; } });
  const [fechado, setFechado] = useState(false);
  if (!novos.length || fechado) return null;
  const nome = `${novos.slice(0, 2).map((t) => t.nome).join(', ')}${novos.length > 2 ? ` e mais ${novos.length - 2}` : ''}`;
  return <ConquistaToast rotulo={novos.length > 1 ? 'Títulos desbloqueados' : 'Título desbloqueado'} nome={nome} icone={novos[0].icone} extra="Equipe no Perfil" onFechar={() => setFechado(true)} />;
}
