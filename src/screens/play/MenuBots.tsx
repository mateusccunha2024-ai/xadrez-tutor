// Menu único de bots (Jogar contra o computador): Personalidades, Liga (100 bots), Stockfish e Maia,
// com o bot escolhido em destaque, busca por nome/rating e filtros por nível e categoria.
import { useState } from 'preact/hooks';
import { Icone } from '../../ui/icons';
import { todasPersonalidades } from '../../bots/personalities';
import { BOTS_LIGA, FAIXAS, numeroLiga } from '../../bots/liga';
import { LEVELS } from '../../chess/levels';
import { CATEGORIAS, NIVEIS, ROTULO_ESTILO, TRACOS_ESTILO, TRACOS_MAIA, TRACOS_STOCKFISH, filtrarBots, type CategoriaBot, type NivelBot } from '../../bots/apresentacao';
import { MAIA_RATINGS, opponentKey, opponentRating, type Opponent } from './state';
import { CartaoBot, DestaqueBot, faixaDoRating, type ItemBot } from '../bots/componentes';
import '../bots/bots.css';

export { faixaDoRating };
export type { ItemBot };
export type ItemMenu = ItemBot & { opp: Opponent };

/** Todos os bots, do mais fraco ao mais forte. */
export function todosOsBots(): ItemMenu[] {
  const pers = (p: ReturnType<typeof todasPersonalidades>[number]): ItemMenu => {
    const n = numeroLiga(p.id);
    return { key: `bot-${p.id}`, opp: { kind: 'persona', id: p.id }, nome: p.nome, avatar: p.avatar, rating: p.rating, desc: p.descricao, n, categoria: n ? 'liga' : 'personalidades', estilo: ROTULO_ESTILO[p.estilo], tracos: n ? [] : TRACOS_ESTILO[p.estilo] };
  };
  const l: ItemMenu[] = [
    ...[...todasPersonalidades(), ...BOTS_LIGA].map(pers),
    ...LEVELS.map((lv): ItemMenu => { const o: Opponent = { kind: 'stockfish', level: lv.id }; return { key: `sf${lv.id}`, opp: o, nome: `Stockfish ${lv.id}`, avatar: 'bot', rating: opponentRating(o), desc: `Motor Stockfish, nível ${lv.nome}. Quanto maior o nível, mais fundo ele calcula e menos erra.`, n: null, categoria: 'stockfish', sub: lv.nome, tracos: TRACOS_STOCKFISH }; }),
    ...MAIA_RATINGS.map((r): ItemMenu => ({ key: `maia${r}`, opp: { kind: 'maia', rating: r }, nome: `Maia ${r}`, avatar: 'brain', rating: r, desc: 'Bot humano: erra como gente de verdade. Carrega na primeira partida.', n: null, categoria: 'maia', sub: 'Rede neural', tracos: TRACOS_MAIA })),
  ];
  return l.sort((a, b) => a.rating - b.rating || a.nome.localeCompare(b.nome));
}

export default function MenuBots({ opp, onEscolher, ligaLib }: { opp: Opponent; onEscolher(o: Opponent): void; ligaLib: number }) {
  const todos = todosOsBots(); // barato (~120 itens) e pega o bot Espelho quando ele é registrado
  const [busca, setBusca] = useState('');
  const [nivel, setNivel] = useState<NivelBot | null>(null);
  const [categoria, setCategoria] = useState<CategoriaBot | null>(null);
  const [ligaTodos, setLigaTodos] = useState(false);
  const selKey = opponentKey(opp);
  const sel = todos.find((b) => b.key === selKey) ?? todos[0];
  const selPreso = sel.n !== null && sel.n > ligaLib;
  const lista = filtrarBots(todos, { busca, nivel, categoria });
  const filtrando = busca.trim() !== '' || nivel !== null || categoria !== null;
  const limpar = () => { setBusca(''); setNivel(null); setCategoria(null); };

  return (
    <div class="liga liga--embed bmw">
     <div class="bm">
      <div class="bm__destaque">
        <DestaqueBot b={sel} preso={selPreso} ligaLib={ligaLib}>
          <a class="bt-dest__ver" href="#/bots"><Icone de="trophy" size={14} /> Progresso da Liga</a>
        </DestaqueBot>
      </div>

      <div class="bm__lista">
        <div class="bm__barra">
          <label class="bm__busca">
            <Icone de="search" size={16} />
            <span class="sr-only">Buscar bot por nome ou rating</span>
            <input type="search" value={busca} placeholder="Buscar por nome ou rating (ex.: Rex, 1500, 1200-1600)" autocomplete="off" enterkeyhint="search"
              onInput={(e) => setBusca((e.currentTarget as HTMLInputElement).value)} />
          </label>
          <div class="bm__chips" role="group" aria-label="Filtrar por nível">
            <button type="button" class="bm__chip" aria-pressed={nivel === null} onClick={() => setNivel(null)}>Todos</button>
            {NIVEIS.map((n) => <button key={n.id} type="button" class="bm__chip" aria-pressed={nivel === n.id} onClick={() => setNivel(nivel === n.id ? null : n.id)}>{n.nome}</button>)}
          </div>
          <div class="bm__chips bm__chips--cat" role="group" aria-label="Filtrar por tipo de bot">
            <button type="button" class="bm__chip" aria-pressed={categoria === null} onClick={() => setCategoria(null)}>Todos os tipos</button>
            {CATEGORIAS.map((c) => <button key={c.id} type="button" class="bm__chip" aria-pressed={categoria === c.id} onClick={() => setCategoria(categoria === c.id ? null : c.id)}>{c.nome}</button>)}
          </div>
        </div>

        <p class="bm__cont" role="status" aria-live="polite">{lista.length === 0 ? 'Nenhum bot encontrado.' : `${lista.length} ${lista.length === 1 ? 'bot' : 'bots'}${filtrando ? (lista.length === 1 ? ' encontrado' : ' encontrados') : ''}`}</p>

        {lista.length === 0 && (
          <div class="bm__vazio"><p>Nenhum bot com esses filtros.</p><button type="button" class="bm__chip" onClick={limpar}>Limpar filtros</button></div>
        )}

        {CATEGORIAS.map((c) => {
          let itens = lista.filter((b) => b.categoria === c.id);
          if (!itens.length) return null;
          // sem busca/filtro a Liga mostra só os liberados e os próximos (100 cartões de uma vez pesam no celular)
          const ligaResumida = c.id === 'liga' && !filtrando && !ligaTodos;
          const total = itens.length;
          if (ligaResumida) itens = itens.filter((b) => (b.n ?? 0) <= Math.max(ligaLib + 4, 10) || b.key === sel.key);
          const grupos = c.id === 'liga'
            ? FAIXAS.map((f, fi) => ({ titulo: f.nome, icone: f.icone, itens: itens.filter((b) => Math.floor(((b.n ?? 1) - 1) / 10) === fi) })).filter((g) => g.itens.length)
            : [{ titulo: '', icone: '', itens }];
          return (
            <section key={c.id} class="bm__sec" aria-labelledby={`bm-${c.id}`}>
              <h3 id={`bm-${c.id}`} class="bm__sec-t">{c.nome}<small>{total}</small></h3>
              <p class="bm__sec-d">{c.desc}</p>
              {grupos.map((g) => (
                <div key={g.titulo} class="bm__grupo">
                  {g.titulo && <h4 class="bm__grupo-t"><span aria-hidden="true">{g.icone}</span> {g.titulo}</h4>}
                  <ul class="bm__grade" role="radiogroup" aria-label={g.titulo || c.nome}>
                    {g.itens.map((b) => (
                      <li key={b.key}><CartaoBot b={b} selecionado={b.key === sel.key} preso={b.n !== null && b.n > ligaLib} ligaLib={ligaLib} onEscolher={() => onEscolher(b.opp)} /></li>
                    ))}
                  </ul>
                </div>
              ))}
              {c.id === 'liga' && !filtrando && (
                <button type="button" class="bm__chip bm__mais" aria-expanded={ligaTodos} onClick={() => setLigaTodos((v) => !v)}>
                  {ligaTodos ? 'Mostrar menos' : `Mostrar os ${total} bots da Liga`}
                </button>
              )}
            </section>
          );
        })}
      </div>
     </div>
    </div>
  );
}
