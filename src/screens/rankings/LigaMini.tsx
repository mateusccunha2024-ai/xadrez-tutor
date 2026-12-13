// Card curto da liga na tela inicial: o gatilho aparece logo ao abrir o app (loop de hábito: gatilho → ação → recompensa).
// `mini`: cartão pequeno ao lado de Missões (nova Início); sem liga carregada mostra só o convite, sem número inventado.
import { useEffect, useState } from 'preact/hooks';
import { Card, Icone } from '../../ui';
import { lerConta, onlineConfigurado } from '../../online/api';
import { zonaLiga, fraseLiga, progressoSubida, ranking, rivalDaLiga, type Liga } from '../../online/ranking';
import './rankings.css';

export function LigaMini({ mini = false }: { mini?: boolean }) {
  const [l, setL] = useState<Liga | null>(null);
  useEffect(() => {
    const t = onlineConfigurado() ? lerConta()?.token : undefined;
    if (!t) return;
    let vivo = true;
    void ranking.liga(t).then((x) => { if (vivo) setL(x); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (mini) {
    const pos = l?.grupo?.pos ? `${l.grupo.pos}º de ${l.grupo.total}` : null;
    const queda = l ? zonaLiga(l) === 'queda' : false;
    const rival = l ? rivalDaLiga(l) : null;
    return (
      <a class="card hn-mini" href="#/rankings">
        <span class="hn-mini__ico" aria-hidden="true"><Icone de="trophy" size={22} /></span>
        <span class="hn-mini__t">{l ? `Liga ${l.nome}` : 'Liga'}</span>
        <span class={`hn-mini__s${queda ? ' hn-mini__s--alerta' : ''}`}>{l ? (pos ? `Você está em ${pos}${queda ? ' · zona de queda' : ''}` : 'Entre num grupo desta semana') : 'Veja sua liga da semana'}</span>
        {rival && <span class="hn-mini__s">Rival: {rival.apelido} (+{rival.diferenca} pts)</span>}
        {l && l.escudos > 0 && <span class="hn-mini__s">🛡 {l.escudos} escudo{l.escudos > 1 ? 's' : ''}</span>}
        {l?.grupo && <span class="hn-barra hn-mini__barra" aria-hidden="true"><span style={{ width: `${Math.round(progressoSubida(l) * 100)}%` }} /></span>}
        {l && <span class="sr-only">{fraseLiga(l)}</span>}
      </a>
    );
  }
  if (!l) return null;
  const pct = Math.round(progressoSubida(l) * 100);
  return (
    <Card href="#/rankings" title={`Liga ${l.nome}${l.grupo?.pos ? ` · ${l.grupo.pos}º de ${l.grupo.total}` : ''}`}>
      <p class={zonaLiga(l) === 'queda' ? 'rk-quase rk-quase--queda' : 'rk-nota'}>{zonaLiga(l) === 'queda' ? '⚠ ' : ''}{fraseLiga(l)}</p>
      {(() => { const r = rivalDaLiga(l); return r ? <p class="rk-nota">Rival: <strong>{r.apelido}</strong> ({r.diferenca} pts à frente)</p> : null; })()}
      {l.escudos > 0 && <p class="rk-nota">🛡 {l.escudos} escudo{l.escudos > 1 ? 's' : ''} contra queda</p>}
      {l.grupo && <div class="rk-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>}
    </Card>
  );
}
