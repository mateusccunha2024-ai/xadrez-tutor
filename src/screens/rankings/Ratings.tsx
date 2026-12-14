// Os 4 ratings da conta: cartão (Perfil e coluna do PC) e botão que abre o mesmo cartão (Início e Jogar online).
import { useEffect, useState } from 'preact/hooks';
import { api, lerConta, onlineConfigurado } from '../../online/api';
import { INFO_POOL, lerRatings, resumoRatings, salvarRatings, type MeusRatings } from '../../online/ratings';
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

function Grade({ r }: { r: MeusRatings }) {
  return (
    <>
      <ul class="ratings__grade">
        {r.itens.map((i) => (
          <li key={i.pool} class={`ratings__item${i.melhor ? ' ratings__item--melhor' : ''}`} title={INFO_POOL[i.pool].tempo}>
            <span class="ratings__ritmo"><Icone de={INFO_POOL[i.pool].icone} size={18} /> {INFO_POOL[i.pool].nome}</span>
            <b class="ratings__n">{i.rating}</b>
            <span class="ratings__p">{i.partidas} {i.partidas === 1 ? 'partida' : 'partidas'}</span>
            {i.melhor && <span class="ratings__selo"><Icone de="crown" size={14} /> Melhor</span>}
          </li>
        ))}
      </ul>
      <p class="ratings__total">Melhor: {r.melhor.rating} ({INFO_POOL[r.melhor.pool].nome}) · {r.partidas} valendo rating</p>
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
        <Icone de="trophy" size={16} /> {texto ?? `Rating ${r.melhor.rating} · ${INFO_POOL[r.melhor.pool].nome}`} <span aria-hidden="true">›</span>
      </button>
      {aberto && <Modal title="Seus ratings" onClose={() => setAberto(false)}><Grade r={r} /></Modal>}
    </>
  );
}
