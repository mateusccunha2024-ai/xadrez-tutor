import { useEffect, useState } from 'preact/hooks';
import { Button, Card } from '../../ui';
import { getProgress } from '../../services';
import { avaliarTilt, eventoDePartida, lerEventos, lerSilencio, silenciar, type EventoTilt, type Sugestao } from '../../progress/tilt';
import { kv } from './logic';

/** Aviso gentil de pausa/treino leve (L14). Só aparece no Treinar, nunca durante partida online; dá para dispensar. */
export default function TiltAviso() {
  const [s, setS] = useState<Sugestao | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      if (typeof location !== 'undefined' && location.hash.startsWith('#/online')) return;
      let jogos: EventoTilt[] = [];
      try { jogos = (await getProgress().listGames()).slice(0, 12).map((g) => eventoDePartida(g.playedAt, g.result)); } catch { /* sem partidas */ }
      const agora = Date.now();
      const r = avaliarTilt([...lerEventos(kv()), ...jogos], { agora, silenciadoAte: lerSilencio(kv()) });
      if (vivo) setS(r);
    })();
    return () => { vivo = false; };
  }, []);
  if (!s) return null;
  return (
    <Card>
      <div role="status">
        <strong>{s.titulo}</strong>
        <p class="muted">{s.texto}</p>
        <div class="actions">
          {s.tipo === 'treino-leve' && <Button variant="secondary" href="#/train?aba=licoes">Lições leves</Button>}
          <Button variant="ghost" onClick={() => { silenciar(kv(), Date.now()); setS(null); }}>Dispensar</Button>
        </div>
      </div>
    </Card>
  );
}
