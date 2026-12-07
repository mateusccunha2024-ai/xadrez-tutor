// Aba Rankings: prova social e senso de conquista ligados ao estudo. Abre na SUA posição (5 acima/5 abaixo),
// mostra quanto falta para passar o próximo (quase lá) e a semana zera toda segunda (todo mundo tem chance de novo).
// Privacidade: só apelido, avatar de catálogo e título; a pessoa escolhe aparecer ou não.
import { useEffect, useState } from 'preact/hooks';
import { Card, EmptyState, Icone, Skeleton } from '../../ui';
import { lerConta, onlineConfigurado } from '../../online/api';
import { proximoMarco, seloTop, variacaoPosicao, textoParabens, CATEGORIAS, diasParaVirar, fraseQuaseLa, ranking, rotuloValor, type Categoria, type Escopo, type LinhaRank, type Periodo, type VisaoRank } from '../../online/ranking';
import { Avatar } from '../social/ui';
import { SeloTitulo } from '../profile/Titulos';
import { useLocation } from '../../app/router';
import { LigaCard } from './LigaCard';
import './rankings.css';

const ehCat = (v: string | undefined): v is Categoria => CATEGORIAS.some((c) => c.id === v);
const PREF = 'xt.rank.pref';
const POS = 'xt.rank.pos';

function Linha({ l, cat, periodo, parabens }: { l: LinhaRank; cat: Categoria; periodo: Periodo; parabens?: (apelido: string) => void }) {
  const medalha = l.pos <= 3 ? ['ouro', 'prata', 'bronze'][l.pos - 1] : '';
  return (
    <li class={`rk-linha${l.eu ? ' rk-linha--eu' : ''}`} aria-current={l.eu ? 'true' : undefined}>
      <span class={`rk-pos${medalha ? ` rk-pos--${medalha}` : ''}`} aria-label={`${l.pos}º lugar`}>{l.pos}</span>
      <Avatar nome={l.apelido} avatar={l.avatar ?? null} tam={36} />
      <span class="rk-nome">
        {l.apelido}{l.eu && <small class="rk-voce"> (você)</small>}
        {l.titulo && <span class="rk-tit"><SeloTitulo id={l.titulo} /></span>}
      </span>
      <span class="rk-valor">{rotuloValor(cat, periodo, l.valor)}</span>
      {parabens && !l.eu && <button type="button" class="rk-parabens" aria-label={`Dar parabéns a ${l.apelido}`} onClick={() => parabens(l.apelido)}><Icone de="party" size={18} /></button>}
    </li>
  );
}

export default function Rankings() {
  const { query } = useLocation();
  const pref = (() => { try { return JSON.parse(localStorage.getItem(PREF) ?? '{}') as { cat?: string; periodo?: Periodo; escopo?: Escopo }; } catch { return {}; } })();
  const [cat, setCat] = useState<Categoria>(ehCat(query.cat) ? query.cat : ehCat(pref.cat) ? pref.cat : 'escola');
  const [periodo, setPeriodo] = useState<Periodo>(pref.periodo === 'geral' ? 'geral' : 'semana');
  const [escopo, setEscopo] = useState<Escopo>(pref.escopo === 'amigos' ? 'amigos' : 'todos');
  const [variacao, setVariacao] = useState<number | null>(null);
  const [v, setV] = useState<VisaoRank | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');
  const conta = onlineConfigurado() ? lerConta() : null;

  const carregar = async () => {
    if (!conta?.token) return;
    setErro('');
    try {
      const r = await ranking.ver(conta.token, cat, periodo, escopo);
      setV(r);
      // subiu desde a última visita? (progresso visível)
      const k = `${cat}:${periodo}:${escopo}:${r.semana}`;
      const mem = (() => { try { return JSON.parse(localStorage.getItem(POS) ?? '{}') as Record<string, number>; } catch { return {}; } })();
      setVariacao(variacaoPosicao(mem[k], r.eu?.pos));
      if (r.eu) localStorage.setItem(POS, JSON.stringify({ ...Object.fromEntries(Object.entries(mem).filter(([x]) => x.endsWith(r.semana))), [k]: r.eu.pos }));
    } catch (e) { setErro(e instanceof Error ? e.message : 'Erro'); }
  };
  useEffect(() => { setV(null); void carregar(); try { localStorage.setItem(PREF, JSON.stringify({ cat, periodo, escopo })); } catch { /* ok */ } }, [cat, periodo, escopo]);

  if (!conta?.token) {
    return (
      <div class="stack rk">
        <h1 class="screen-title">Rankings</h1>
        <EmptyState title="Entre na conta para ver os rankings" text="Com uma conta (só apelido) você aparece no ranking da semana e vê seus amigos." action={<a class="btn btn--primary" href="#/profile">Ir para o Perfil</a>} />
      </div>
    );
  }

  const info = CATEGORIAS.find((c) => c.id === cat)!;
  const darParabens = escopo === 'amigos' ? (apelido: string) => {
    void ranking.parabens(conta.token, apelido).then(() => setAviso(`Parabéns enviado para ${apelido}!`)).catch((e) => setAviso(e instanceof Error ? e.message : 'Não deu agora.'));
  } : undefined;
  const quase = v ? fraseQuaseLa(v) : null;
  const trocarAparecer = async (aparecer: boolean) => {
    setSalvando(true);
    try { await ranking.aparecer(conta.token, aparecer); await carregar(); } catch (e) { setErro(e instanceof Error ? e.message : 'Erro'); }
    setSalvando(false);
  };

  return (
    <div class="stack rk">
      <h1 class="screen-title">Rankings</h1>
      <LigaCard token={conta.token} />
      <div class="rk-cats" role="tablist" aria-label="Categoria">
        {CATEGORIAS.map((c) => (
          <button key={c.id} type="button" role="tab" class="rk-cat" aria-selected={cat === c.id} aria-controls="rk-painel" onClick={() => { setCat(c.id); history.replaceState(null, '', `#/rankings?cat=${c.id}`); }}>
            <Icone de={c.icone} size={18} /> {c.nome}
          </button>
        ))}
      </div>
      <div class="rk-filtros">
        <div class="tabs" role="group" aria-label="Período">
          {(['semana', 'geral'] as const).map((p) => <button key={p} type="button" class="tabs__tab" aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>{p === 'semana' ? 'Semana' : 'Geral'}</button>)}
        </div>
        <div class="tabs" role="group" aria-label="Quem aparece">
          {(['todos', 'amigos'] as const).map((e) => <button key={e} type="button" class="tabs__tab" aria-pressed={escopo === e} onClick={() => setEscopo(e)}>{e === 'todos' ? 'Todos' : 'Amigos'}</button>)}
        </div>
      </div>

      <div id="rk-painel" role="tabpanel" class="stack">
        <p class="rk-dica">{info.dica}{periodo === 'semana' && v ? ` Zera em ${diasParaVirar(v.semana)} dia${diasParaVirar(v.semana) === 1 ? '' : 's'}.` : ''}</p>
        {erro && <p class="rk-nota" role="alert">Não deu para carregar: {erro} <button type="button" class="jx-link" onClick={() => void carregar()}>Tentar de novo</button></p>}
        {!erro && !v && <Skeleton height="240px" label="Carregando o ranking" />}
        {v && textoParabens(v.voce.parabens ?? []) && <p class="rk-quase"><Icone de="party" size={16} class="ico-inline" /> {textoParabens(v.voce.parabens ?? [])}</p>}
        {aviso && <p class="rk-nota" role="status">{aviso}</p>}
        {v && v.eu && (
          <Card>
            <p class="rk-eu"><strong>Você está em {v.eu.pos}º</strong> de {v.total} · {rotuloValor(cat, periodo, v.eu.valor)}{seloTop(v.eu.pos, v.total) && <span class="rk-selo">{seloTop(v.eu.pos, v.total)}</span>}</p>
            {variacao !== null && variacao > 0 && <p class="rk-subiu">▲ Subiu {variacao} posiç{variacao === 1 ? 'ão' : 'ões'} desde a sua última visita</p>}
            {quase && <p class="rk-quase">{quase}</p>}
            {periodo === 'geral' && cat !== 'jogador' && (() => { const m = proximoMarco(v.eu.valor); return m ? <p class="rk-nota">Próximo marco: {rotuloValor(cat, 'geral', m.marco)} (faltam {m.falta.toLocaleString('pt-BR')}).</p> : null; })()}
          </Card>
        )}
        {v && !v.eu && v.voce.aparece && (
          <p class="rk-nota">Você ainda não pontuou aqui {periodo === 'semana' ? 'nesta semana' : ''}. {cat === 'escola' ? 'Uma lição já vale 10 pontos.' : cat === 'bots' ? 'Vença o computador para entrar.' : cat === 'moedas' ? 'Faça uma missão ou abra o baú.' : 'Jogue uma partida para entrar.'} {(cat === 'jogador' || cat === 'online') && <a href="#/online">Jogar online</a>}{cat === 'bots' && <a href="#/play">Jogar contra o computador</a>}{cat === 'escola' && <a href="#/train?aba=escola">Abrir a Escola</a>}</p>
        )}
        {v && v.total === 0 && <EmptyState title="Ninguém pontuou ainda" text={escopo === 'amigos' ? 'Chame um amigo para estudar com você.' : 'Seja a primeira pessoa do ranking!'} />}
        {v && escopo === 'amigos' && v.total > 1 && <p class="rk-nota">Quer passar alguém? <a href="#/amigos">Desafie um amigo para uma partida</a>.</p>}
        {v && escopo === 'amigos' && v.total <= 1 && <p class="rk-nota">Ranking com amigos é mais divertido. <a href="#/amigos">Adicionar amigos</a></p>}
        {v && v.top.length > 0 && (
          <ol class="rk-lista" aria-label={`Top ${v.top.length}: ${info.nome}`}>
            {v.top.map((l) => <Linha key={`t${l.pos}${l.apelido}`} l={l} cat={cat} periodo={periodo} parabens={darParabens} />)}
          </ol>
        )}
        {v && v.perto.length > 0 && (
          <>
            <p class="rk-sep" aria-hidden="true">···</p>
            <ol class="rk-lista" aria-label="Perto de você">
              {v.perto.map((l) => <Linha key={`p${l.pos}${l.apelido}`} l={l} cat={cat} periodo={periodo} />)}
            </ol>
          </>
        )}
      </div>

      <Card title="Como ganhar pontos">
        <ul class="rk-como">
          <li><a href="#/train?aba=escola">Lição da Escola</a>: 10 pontos (+5 se não errar nada) · prova aprovada: 15 · exercício: 1</li>
          <li><a href="#/train?aba=puzzles">Puzzle certo</a>: 2 pontos (até 100 por dia)</li>
          <li><a href="#/play">Vencer o computador</a>: 5 pontos na liga (+1 por partida terminada)</li>
          <li><a href="#/online">Vencer online</a>: 5 pontos na liga e sobe no 1v1</li>
          <li>Primeiro estudo ou partida de cada dia: +5 na liga (bônus de presença)</li>
          <li>Estudar em 3 dias da semana dá um escudo contra queda</li>
        </ul>
      </Card>

      {v && (
        <Card title="Sua privacidade">
          <p class="rk-nota">No ranking aparecem só o seu apelido, o avatar e o título. Nada de nome, idade ou foto.</p>
          {v.voce.ocultoAdm
            ? <p class="rk-nota">A administração tirou sua conta dos rankings.</p>
            : (
              <label class="rk-chave">
                <input type="checkbox" checked={v.voce.aparece} disabled={salvando} onChange={(e) => void trocarAparecer((e.currentTarget as HTMLInputElement).checked)} />
                <span>Aparecer nos rankings</span>
              </label>
            )}
          {!v.voce.aparece && v.voce.escolha === null && v.voce.maior13 !== true && !v.voce.ocultoAdm && (
            <p class="rk-nota">Contas de menores de 13 anos (ou sem idade informada) começam fora do ranking. Você pode entrar quando quiser.</p>
          )}
        </Card>
      )}
    </div>
  );
}
