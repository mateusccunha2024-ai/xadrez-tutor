// Liga de Bots: 100 adversários em sequência (do "acabei de aprender o cavalo" ao impossível).
// Vencer um bot libera o próximo e dá o título "Venceu <Nome>". Visual próprio, inspirado no chess.com.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Icone } from '../../ui';
import { getProgress } from '../../services';
import { BOTS_LIGA, FAIXAS, TOTAL_LIGA, liberadoAte, vencidosLiga } from '../../bots/liga';
import './bots.css';

export default function Bots() {
  const [venc, setVenc] = useState<Set<number>>(new Set());
  const [sel, setSel] = useState<number | null>(null);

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
  const bot = BOTS_LIGA[n - 1];
  const faixa = FAIXAS[Math.floor((n - 1) / 10)];
  const pct = Math.round((venc.size / TOTAL_LIGA) * 100);
  const bloqueado = n > lib;

  return (
    <div class="liga">
      <header class="liga__topo">
        <div class="liga__titulo"><Icone de="bot" size={22} /><h1>Liga de Bots</h1></div>
        <div class="liga__prog" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL_LIGA} aria-valuenow={venc.size} aria-label="Bots vencidos">
          <div class="liga__barra"><span style={{ width: `${pct}%` }} /></div>
          <span class="liga__num"><b>{venc.size}</b>/{TOTAL_LIGA}</span>
        </div>
      </header>

      <section class={`liga__palco${bloqueado ? ' is-lock' : ''}`} aria-live="polite">
        <div class="liga__avatar" data-faixa={Math.floor((n - 1) / 10)} aria-hidden="true">{bloqueado ? <Icone de="lock" size={40} /> : bot.avatar}</div>
        <div class="liga__info">
          <span class="liga__faixa">#{n} · {faixa.nome}</span>
          <h2>{bot.nome} <span class="liga__rating">{bot.rating}</span></h2>
          <p class="liga__fala">“{bot.descricao}”</p>
          {venc.has(n) && <span class="liga__selo"><Icone de="medal" size={14} /> Venceu {bot.nome}</span>}
        </div>
        {bloqueado
          ? <p class="liga__aviso">Vença o bot #{lib} para liberar.</p>
          : <a class="liga__jogar" href={`#/play?bot=${bot.id}`}>{venc.has(n) ? 'Jogar de novo' : 'Jogar'}</a>}
      </section>

      {FAIXAS.map((f, fi) => {
        const ganhos = Array.from({ length: 10 }, (_, i) => fi * 10 + i + 1).filter((x) => venc.has(x)).length;
        return (
          <section key={f.nome} class="liga__grupo">
            <h3><span aria-hidden="true">{f.icone}</span> {f.nome}<small>{ganhos}/10</small></h3>
            <ul class="liga__grade">
              {BOTS_LIGA.slice(fi * 10, fi * 10 + 10).map((b, i) => {
                const k = fi * 10 + i + 1;
                const est = venc.has(k) ? 'ok' : k <= lib ? 'livre' : 'lock';
                return (
                  <li key={b.id}>
                    <button type="button" class={`liga__bot is-${est}${k === n ? ' is-sel' : ''}`} data-faixa={fi} aria-pressed={k === n}
                      aria-label={`${b.nome}, ${b.rating}${est === 'ok' ? ', vencido' : est === 'lock' ? ', bloqueado' : ''}`} onClick={() => setSel(k)}>
                      <span class="liga__mini" aria-hidden="true">{est === 'lock' ? <Icone de="lock" size={16} /> : b.avatar}</span>
                      <span class="liga__nome">{b.nome}</span>
                      <span class="liga__r">{b.rating}</span>
                      {est === 'ok' && <span class="liga__check" aria-hidden="true"><Icone de="check" size={12} /></span>}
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
