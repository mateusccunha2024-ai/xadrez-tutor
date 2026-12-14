import { useEffect, useState } from 'preact/hooks';
import { EVENTO_ATUALIZAR, EVENTO_SINO, ID_ATUALIZACAO, lerSino, limparSino, marcarLidas, type Notif } from '../platform/sino';
import { Icone } from './icons';
import './sino.css';
import { useVoltar } from '../platform/voltar';

const quando = (t: number) => { const m = Math.round((Date.now() - t) / 60_000); return m < 1 ? 'agora' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };

/** Sino da tela inicial: todas as notificações recebidas, dentro do app. */
export function Sino() {
  const [lista, setLista] = useState<Notif[]>(lerSino);
  const [aberto, setAberto] = useState(false);
  useEffect(() => { const f = () => setLista(lerSino()); window.addEventListener(EVENTO_SINO, f); return () => window.removeEventListener(EVENTO_SINO, f); }, []);
  useVoltar(aberto && (() => setAberto(false)));
  const n = lista.filter((x) => !x.lida).length;
  const abrir = () => { setAberto(!aberto); if (!aberto && n) marcarLidas(); };
  return (
    <div class="sino">
      <button type="button" class={`sino__btn${n ? ' sino__btn--novo' : ''}`} aria-label={n ? `Notificações: ${n} novas` : 'Notificações'} aria-expanded={aberto} onClick={abrir}>
        <span class="sino__ico" aria-hidden="true"><Icone de="bell" size={20} /></span>{n > 0 && <b class="sino__n">{n > 9 ? '9+' : n}</b>}
      </button>
      {aberto && (
        <div class="sino__painel" role="dialog" aria-label="Notificações">
          <div class="sino__topo"><strong>Notificações</strong>{lista.length > 0 && <button type="button" class="sino__limpar" onClick={limparSino}>Limpar</button>}</div>
          {lista.length === 0 ? <p class="sino__vazio">Nenhuma notificação.</p> : (
            <ul>
              {lista.map((x) => (
                <li key={x.id}>
                  <a href={x.rota || '#/'} onClick={(e) => { setAberto(false); if (x.id === ID_ATUALIZACAO) { e.preventDefault(); window.dispatchEvent(new Event(EVENTO_ATUALIZAR)); } }}><b>{x.titulo}</b>{x.corpo && <span>{x.corpo}</span>}<small>{quando(x.em)}</small></a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
