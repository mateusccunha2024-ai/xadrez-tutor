// Os 4 ratings da conta: cartão (Perfil e coluna do PC) e botão que abre o mesmo cartão (Início e Jogar online).
import { useEffect, useState } from 'preact/hooks';
import { api, lerConta, onlineConfigurado } from '../../online/api';
import { INFO_POOL, lerRatings, resumoRatings, rotuloRating, salvarRatings, type ItemRating, type MeusRatings } from '../../online/ratings';
import type { PoolRating } from '../../online/protocol';
import { Icone, Modal } from '../../ui';
import './ratings.css';

function useMeusRatings(): MeusRatings | null {
  const [conta] = useState(() => (onlineConfigurado() ? lerConta() : null));
  const [r, setR] = useState<MeusRatings | null>(() => (conta ? lerRatings(conta.apelido) : null));
  useEffect(() => {
    if (!conta?.token) return;
    let vivo = true;
    api.me(conta.token).then((m) => {
      const novo = resumoRatings(m);
      salvarRatings(novo);
      if (vivo) setR(novo);
    }).catch(() => { /* sem rede: fica a cópia local */ });
    return () => { vivo = false; };
  }, []);
  return r;
}

/** Gráfico do rating depois de cada partida (as últimas 60) de um ritmo. */
function Grafico({ i }: { i: ItemRating }) {
  const s = i.serie ?? [];
  if (s.length < 2) return <p class="ratings__vazio">Jogue partidas valendo em {INFO_POOL[i.pool].nome} para ver o gráfico.</p>;
  const L = 300, A = 90, M = 4;
  const min = Math.min(...s), max = Math.max(...s);
  const faixa = Math.max(20, max - min);
  const x = (k: number) => M + (k * (L - 2 * M)) / (s.length - 1);
  const y = (v: number) => A - M - ((v - min) * (A - 2 * M)) / faixa;
  const pts = s.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <figure class="ratings__graf">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${INFO_POOL[i.pool].nome}: de ${s[0]} para ${s[s.length - 1]} nas últimas ${s.length} partidas; mínimo ${min}, máximo ${max}`}>
        <polyline points={`${x(0)},${A} ${pts} ${x(s.length - 1)},${A}`} class="ratings__area" />
        <polyline points={pts} class="ratings__linha" />
        <circle cx={x(s.length - 1)} cy={y(s[s.length - 1])} r="3.5" class="ratings__ponto" />
      </svg>
      <figcaption class="ratings__eixo"><span>mín. {min}</span><span>{s.length} partidas</span><span>máx. {max}</span></figcaption>
    </figure>
  );
}

function Grade({ r }: { r: MeusRatings }) {
  const [sel, setSel] = useState<PoolRating>(r.melhor.pool);
  const atual = r.itens.find((i) => i.pool === sel) ?? r.melhor;
  return (
    <>
      <ul class="ratings__grade">
        {r.itens.map((i) => (
          <li key={i.pool} class={`ratings__item${i.melhor ? ' ratings__item--melhor' : ''}`} title={INFO_POOL[i.pool].tempo}>
            <span class="ratings__ritmo"><Icone de={INFO_POOL[i.pool].icone} size={18} /> {INFO_POOL[i.pool].nome}</span>
            <b class="ratings__n">{rotuloRating(i)}</b>
            <span class="ratings__p">{i.partidas} {i.partidas === 1 ? 'partida' : 'partidas'}</span>
            {i.recorde != null && i.recorde > i.rating && <span class="ratings__p">Recorde {i.recorde}</span>}
            {i.melhor && <span class="ratings__selo"><Icone de="crown" size={14} /> Melhor</span>}
          </li>
        ))}
      </ul>
      <p class="ratings__total">Melhor: {rotuloRating(r.melhor)} ({INFO_POOL[r.melhor.pool].nome}) · {r.partidas} valendo rating</p>
      {r.itens.some((i) => i.provisorio) && <p class="ratings__total">“?” = rating provisório: ainda muda bastante a cada partida, até o sistema conhecer seu nível.</p>}
      <section class="ratings__hist" aria-label="Histórico de rating">
        <div class="ratings__abas" role="group" aria-label="Ritmo do gráfico">
          {r.itens.map((i) => (
            <button key={i.pool} type="button" class="chip" aria-pressed={i.pool === sel} onClick={() => setSel(i.pool)}>{INFO_POOL[i.pool].nome}</button>
          ))}
        </div>
        <Grafico i={atual} />
      </section>
    </>
  );
}

/** Sem conta online, não mostra nada. */
export function CartaoRatings() {
  const r = useMeusRatings();
  if (!r) return null;
  return (
    <section class="card ratings" aria-label="Seus ratings">
      <h2 class="ratings__h">Seus ratings</h2>
      <Grade r={r} />
    </section>
  );
}

/** `texto`: rótulo do botão (sem ele, o melhor rating). */
export function BotaoRatings({ texto }: { texto?: string }) {
  const r = useMeusRatings();
  const [aberto, setAberto] = useState(false);
  if (!r) return texto ? <span class="chip">{texto}</span> : null;
  return (
    <>
      <button type="button" class="ratings__botao" aria-haspopup="dialog" onClick={() => setAberto(true)}>
        <Icone de="trophy" size={16} /> {texto ?? `Rating ${rotuloRating(r.melhor)} · ${INFO_POOL[r.melhor.pool].nome}`} <span aria-hidden="true">›</span>
      </button>
      {aberto && <Modal title="Seus ratings" onClose={() => setAberto(false)}><Grade r={r} /></Modal>}
    </>
  );
}
