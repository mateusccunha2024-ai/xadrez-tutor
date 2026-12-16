// Liga de Bots: 100 adversários em sequência (do "acabei de aprender o cavalo" ao impossível).
// Vencer um bot libera o próximo e dá o título "Venceu <Nome>". Visual próprio do Metchess.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Icone } from '../../ui';
import { getProgress } from '../../services';
import { BOTS_LIGA, FAIXAS, TOTAL_LIGA, liberadoAte, vencidosLiga } from '../../bots/liga';
import { NIVEIS, ROTULO_ESTILO, filtrarBots, type NivelBot } from '../../bots/apresentacao';
import { CartaoBot, DestaqueBot, type ItemBot } from './componentes';
import './bots.css';

const ITENS: (ItemBot & { id: string })[] = BOTS_LIGA.map((b, i) => ({
  id: b.id, key: b.id, nome: b.nome, avatar: b.avatar, rating: b.rating, desc: b.descricao, categoria: 'liga', n: i + 1, estilo: ROTULO_ESTILO[b.estilo], tracos: [],
}));

export default function Bots() {
  const [venc, setVenc] = useState<Set<number>>(new Set());
  const [sel, setSel] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [nivel, setNivel] = useState<NivelBot | null>(null);

  useEffect(() => {
    let vivo = true;
    const ler = () => {
      getProgress().listGames().then((gs) => {
        if (!vivo) return;
        const v = vencidosLiga(gs.filter((g) => g.result === 1 && g.opponentKey).map((g) => g.opponentKey!));
        setVenc(v);
        setSel(liberadoAte(v));
      }).catch(() => setSel((s) => s ?? 1));
    };
    ler();
    window.addEventListener('xt:game-saved', ler);
    return () => { vivo = false; window.removeEventListener('xt:game-saved', ler); };
  }, []);

  const lib = useMemo(() => liberadoAte(venc), [venc]);
  const n = sel ?? lib;
  const bot = ITENS[n - 1];
  const pct = Math.round((venc.size / TOTAL_LIGA) * 100);
  const bloqueado = n > lib;
  const lista = useMemo(() => filtrarBots(ITENS, { busca, nivel, categoria: null }), [busca, nivel]);

  return (
    <div class="liga bmw">
     <div class="bm bm--liga">
      <header class="liga__topo bm__topo">
        <div class="liga__titulo"><Icone de="bot" size={22} /><h1>Liga de Bots</h1></div>
        <div class="liga__prog" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL_LIGA} aria-valuenow={venc.size} aria-label="Bots vencidos">
          <div class="liga__barra"><span style={{ width: `${pct}%` }} /></div>
          <span class="liga__num"><b>{venc.size}</b>/{TOTAL_LIGA}</span>
        </div>
      </header>

      <div class="bm__destaque">
        <DestaqueBot b={bot} preso={bloqueado} ligaLib={lib} vencido={venc.has(n)}>
          {bloqueado
            ? <p class="liga__aviso">Vença o bot #{lib} para liberar.</p>
            : <a class="liga__jogar" href={`#/play?bot=${bot.id}`}>{venc.has(n) ? 'Jogar de novo' : 'Jogar'}</a>}
        </DestaqueBot>
      </div>

      <div class="bm__lista">
        <div class="bm__barra">
          <label class="bm__busca">
            <Icone de="search" size={16} />
            <span class="sr-only">Buscar bot da Liga por nome ou rating</span>
            <input type="search" value={busca} placeholder="Buscar por nome ou rating" autocomplete="off" enterkeyhint="search" onInput={(e) => setBusca((e.currentTarget as HTMLInputElement).value)} />
          </label>
          <div class="bm__chips" role="group" aria-label="Filtrar por nível">
            <button type="button" class="bm__chip" aria-pressed={nivel === null} onClick={() => setNivel(null)}>Todos</button>
            {NIVEIS.map((x) => <button key={x.id} type="button" class="bm__chip" aria-pressed={nivel === x.id} onClick={() => setNivel(nivel === x.id ? null : x.id)}>{x.nome}</button>)}
          </div>
        </div>
        <p class="bm__cont" role="status" aria-live="polite">{lista.length === 0 ? 'Nenhum bot encontrado.' : `${lista.length} de ${TOTAL_LIGA} bots`}</p>

        {FAIXAS.map((f, fi) => {
          const itens = lista.filter((b) => Math.floor((b.n! - 1) / 10) === fi);
          if (!itens.length) return null;
          const ganhos = Array.from({ length: 10 }, (_, i) => fi * 10 + i + 1).filter((x) => venc.has(x)).length;
          return (
            <section key={f.nome} class="bm__sec" aria-labelledby={`lg-${fi}`}>
              <h3 id={`lg-${fi}`} class="bm__sec-t"><span aria-hidden="true">{f.icone}</span> {f.nome}<small>{ganhos}/10</small></h3>
              <ul class="bm__grade" role="radiogroup" aria-label={f.nome}>
                {itens.map((b) => (
                  <li key={b.id}><CartaoBot b={b} selecionado={b.n === n} preso={b.n! > lib} ligaLib={lib} vencido={venc.has(b.n!)} travar={false} onEscolher={() => setSel(b.n!)} /></li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
     </div>
    </div>
  );
}
