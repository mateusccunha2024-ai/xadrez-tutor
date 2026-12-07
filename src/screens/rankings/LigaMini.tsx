// Card curto da liga na tela inicial: o gatilho aparece logo ao abrir o app (loop de hábito: gatilho → ação → recompensa).
import { useEffect, useState } from 'preact/hooks';
import { Card } from '../../ui';
import { lerConta, onlineConfigurado } from '../../online/api';
import { zonaLiga, fraseLiga, progressoSubida, ranking, rivalDaLiga, type Liga } from '../../online/ranking';
import './rankings.css';

export function LigaMini() {
  const [l, setL] = useState<Liga | null>(null);
  useEffect(() => {
    const t = onlineConfigurado() ? lerConta()?.token : undefined;
    if (!t) return;
    let vivo = true;
    void ranking.liga(t).then((x) => { if (vivo) setL(x); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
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
