// Pausa saudável (Fase P2): depois de ~40 min de uso contínuo, o Clever Hans sugere uma pausa.
// Não bloqueia a tela, não usa culpa e some com um toque. Nunca aparece em partida online.
import { useEffect, useState } from 'preact/hooks';
import { Button } from '../ui';
import { PAUSA_KEY, adiar, deveSugerir, minutosDeUso, novoEstado, parsePausa, tocar, type EstadoPausa } from '../progress/pausa';
import './pausa.css';
import { contarEvento } from '../platform/metricas';

const ler = (): EstadoPausa | null => { try { return parsePausa(localStorage.getItem(PAUSA_KEY)); } catch { return null; } };
const gravar = (e: EstadoPausa): void => { try { localStorage.setItem(PAUSA_KEY, JSON.stringify(e)); } catch { /* sem armazenamento */ } };
const emOnline = (): boolean => typeof location !== 'undefined' && location.hash.startsWith('#/online');

export function PausaWatcher() {
  const [min, setMin] = useState(0);
  useEffect(() => {
    let ultimaGravacao = 0;
    const toque = () => {
      const agora = Date.now();
      if (agora - ultimaGravacao < 15_000) return; // poupa o armazenamento
      ultimaGravacao = agora;
      gravar(tocar(ler(), agora));
    };
    const checar = () => {
      const e = ler();
      const agora = Date.now();
      if (!document.hidden && deveSugerir(e, agora, emOnline())) setMin(minutosDeUso(e!, agora));
    };
    toque();
    window.addEventListener('pointerdown', toque, { passive: true });
    window.addEventListener('keydown', toque);
    const i = window.setInterval(checar, 60_000);
    return () => { window.removeEventListener('pointerdown', toque); window.removeEventListener('keydown', toque); clearInterval(i); };
  }, []);
  if (!min) return null;
  const continuar = () => { const agora = Date.now(); gravar(adiar(ler() ?? novoEstado(agora), agora)); contarEvento('pausa_nao'); setMin(0); };
  const pausar = () => { gravar(novoEstado(Date.now())); contarEvento('pausa_sim'); setMin(0); };
  return (
    <div class="pausa" role="status" aria-live="polite">
      <strong>Que tal uma pausa?</strong>
      <p>Você está estudando há {min} minutos. Levantar, beber água e olhar para longe ajuda a memória a guardar o que aprendeu.</p>
      <div class="actions">
        <Button onClick={pausar}>Vou dar uma pausa</Button>
        <Button variant="ghost" onClick={continuar}>Continuar mais um pouco</Button>
      </div>
    </div>
  );
}
