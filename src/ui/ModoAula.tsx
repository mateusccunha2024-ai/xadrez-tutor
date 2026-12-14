import { useEffect } from 'preact/hooks';
import { Board } from './Board';
import { Button } from './Button';
import { useVoltar } from '../platform/voltar';

export interface ModoAulaProps {
  fen: string;
  orientation?: 'white' | 'black';
  lastMove?: [string, string];
  /** Texto grande ao lado (ex.: lance atual). */
  legenda?: string;
  onAnterior?: () => void;
  onProximo?: () => void;
  onFechar: () => void;
}

/** Modo aula: tela cheia, tabuleiro grande (paisagem) e texto grande. O app NÃO transmite sozinho: use "Transmitir tela" do Android. */
export function ModoAula({ fen, orientation = 'white', lastMove, legenda, onAnterior, onProximo, onFechar }: ModoAulaProps) {
  useVoltar(onFechar);
  useEffect(() => {
    try { void document.documentElement.requestFullscreen?.()?.catch(() => {}); } catch { /* sem tela cheia */ }
    return () => { try { if (document.fullscreenElement) void document.exitFullscreen?.()?.catch(() => {}); } catch { /* ok */ } };
  }, []);
  return (
    <div class="aula" role="dialog" aria-label="Modo aula">
      <div class="aula__tab"><Board fen={fen} orientation={orientation} lastMove={lastMove} label="Tabuleiro do modo aula" /></div>
      <div class="aula__lado">
        {legenda && <b>{legenda}</b>}
        <small>Para mostrar na TV: deslize a barra do Android e toque em “Transmitir tela” (ou “Smart View”). O app não transmite sozinho.</small>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {onAnterior && <Button variant="secondary" onClick={onAnterior}>‹ Voltar</Button>}
          {onProximo && <Button variant="secondary" onClick={onProximo}>Avançar ›</Button>}
          <Button variant="ghost" onClick={onFechar}>Sair do modo aula</Button>
        </div>
      </div>
    </div>
  );
}
