// Menu único de bots (Jogar contra o computador): personagens, Liga (100 bots), Stockfish e Maia juntos,
// ordenados por rating (100 → o mais forte) e agrupados em faixas. Visual da Liga de Bots.
import { Icone, temIcone } from '../../ui/icons';
import { todasPersonalidades } from '../../bots/personalities';
import { BOTS_LIGA, FAIXAS, numeroLiga } from '../../bots/liga';
import { LEVELS } from '../../chess/levels';
import { MAIA_RATINGS, opponentKey, opponentRating, type Opponent } from './state';
import '../bots/bots.css';

export interface ItemBot { key: string; opp: Opponent; nome: string; avatar: string; rating: number; desc: string; n: number | null }

/** Todos os bots, do mais fraco ao mais forte. */
export function todosOsBots(): ItemBot[] {
  const l: ItemBot[] = [
    ...[...todasPersonalidades(), ...BOTS_LIGA].map((p): ItemBot => ({ key: `bot-${p.id}`, opp: { kind: 'persona', id: p.id }, nome: p.nome, avatar: p.avatar, rating: p.rating, desc: p.descricao, n: numeroLiga(p.id) })),
    ...LEVELS.map((lv): ItemBot => { const o: Opponent = { kind: 'stockfish', level: lv.id }; return { key: `sf${lv.id}`, opp: o, nome: `Stockfish ${lv.id}`, avatar: 'bot', rating: opponentRating(o), desc: `Motor Stockfish, nível ${lv.nome}.`, n: null }; }),
    ...MAIA_RATINGS.map((r): ItemBot => ({ key: `maia${r}`, opp: { kind: 'maia', rating: r }, nome: `Maia ${r}`, avatar: 'brain', rating: r, desc: 'Bot humano: erra como gente de verdade. Carrega na primeira partida.', n: null })),
  ];
  return l.sort((a, b) => a.rating - b.rating || a.nome.localeCompare(b.nome));
}
export const faixaDoRating = (r: number): number => Math.max(0, Math.min(9, Math.floor((r - 100) / 310)));

export default function MenuBots({ opp, onEscolher, ligaLib }: { opp: Opponent; onEscolher(o: Opponent): void; ligaLib: number }) {
  const todos = todosOsBots();
  const selKey = opponentKey(opp);
  const sel = todos.find((b) => b.key === selKey) ?? todos[0];
  const av = (a: string, size: number) => (temIcone(a) ? <Icone de={a} size={size} /> : a);
  return (
    <div class="liga liga--embed">
      <section class="liga__palco" aria-live="polite">
        <div class="liga__avatar" data-faixa={faixaDoRating(sel.rating)} aria-hidden="true">{av(sel.avatar, 40)}</div>
        <div class="liga__info">
          <span class="liga__faixa">{sel.n ? `Liga #${sel.n} · ` : ''}{FAIXAS[faixaDoRating(sel.rating)].nome}</span>
          <h2>{sel.nome} <span class="liga__rating">{sel.rating}</span></h2>
          <p class="liga__fala">“{sel.desc}”</p>
        </div>
        <a class="liga__ver" href="#/bots"><Icone de="trophy" size={14} /> Progresso da Liga</a>
      </section>
      {FAIXAS.map((f, fi) => {
        const lista = todos.filter((b) => faixaDoRating(b.rating) === fi);
        if (!lista.length) return null;
        return (
          <section key={f.nome} class="liga__grupo">
            <h3><span aria-hidden="true">{f.icone}</span> {f.nome}<small>{lista[0].rating}–{lista[lista.length - 1].rating}</small></h3>
            <ul class="liga__grade" role="radiogroup" aria-label={f.nome}>
              {lista.map((b) => {
                const preso = b.n !== null && b.n > ligaLib;
                return (
                  <li key={b.key}>
                    <button type="button" role="radio" aria-checked={b.key === sel.key} disabled={preso} data-faixa={fi}
                      class={`liga__bot is-${preso ? 'lock' : 'livre'}${b.key === sel.key ? ' is-sel' : ''}`}
                      aria-label={`${b.nome}, ${b.rating}${preso ? `, bloqueado: vença o bot ${ligaLib} da Liga` : ''}`} onClick={() => onEscolher(b.opp)}>
                      <span class="liga__mini" aria-hidden="true">{preso ? <Icone de="lock" size={16} /> : av(b.avatar, 22)}</span>
                      <span class="liga__nome">{b.nome}</span>
                      <span class="liga__r">{b.rating}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
