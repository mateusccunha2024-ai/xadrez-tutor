// Palco: overlay em tela cheia para as celebrações "estilo console".
// Sempre pulável (botão, Esc ou toque em qualquer lugar), foco no botão e devolvido ao fechar.
// Sem animação (setting ou sistema), mostra direto o estado final.
import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { efeitosPermitidos } from '../motion';
import { PRIORIDADE, useVezFx } from './fila';
import { tocarFx, type SomFx } from './sons';
import './fx.css';
import { useVoltar } from '../../platform/voltar';

export interface PalcoProps {
  /** Nome do diálogo para leitores de tela. */
  rotulo: string;
  onFechar: () => void;
  /** Fecha sozinho depois de N ms (opcional). */
  duracao?: number;
  /** Texto do botão (padrão: "Continuar"). */
  botao?: string;
  som?: SomFx;
  /** Classe da cena (ex.: fx-nivel). */
  classe?: string;
  prioridade?: number;
  /** Chamado quando o Palco aparece de fato (depois de esperar a vez na fila). */
  aoAbrir?: () => void;
  /** Desiste se não ganhar a vez em N ms (chama onFechar sem aparecer). Padrão: 1500 ms para cenas da partida, que perdem o sentido atrasadas. */
  prazoEspera?: number;
  children?: ComponentChildren;
}

export function Palco(p: PalcoProps) {
  const prioridade = p.prioridade ?? PRIORIDADE.grande;
  const vez = useVezFx(prioridade);
  const prazo = p.prazoEspera ?? (prioridade === PRIORIDADE.partida ? 1500 : 0);
  const desistir = useRef(p.onFechar);
  desistir.current = p.onFechar;
  const jaAbriu = useRef(false);
  if (vez) jaAbriu.current = true;
  useEffect(() => {
    if (vez || jaAbriu.current || !prazo) return;
    const t = setTimeout(() => { if (!jaAbriu.current) desistir.current(); }, prazo);
    return () => clearTimeout(t);
  }, [vez, prazo]);
  if (!vez || typeof document === 'undefined') return null;
  return createPortal(<PalcoAberto {...p} />, document.body);
}

function PalcoAberto({ rotulo, onFechar, duracao, botao = 'Continuar', som, classe = '', aoAbrir, children }: PalcoProps) {
  const btn = useRef<HTMLButtonElement>(null);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useVoltar(() => fechar.current());
  const [estatico] = useState(() => !efeitosPermitidos());

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    btn.current?.focus({ preventScroll: true });
    if (som) tocarFx(som);
    aoAbrir?.();
    const onKey = (e: KeyboardEvent) => {
      // captura + stopImmediatePropagation: o Palco consome a tecla antes de um Modal aberto por baixo
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fechar.current(); }
      else if (e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); btn.current?.focus(); } // só há um botão: o foco fica nele
    };
    document.addEventListener('keydown', onKey, true);
    const t = duracao ? setTimeout(() => fechar.current(), duracao) : 0;
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (t) clearTimeout(t);
      if (prev && prev.isConnected) prev.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div class={`fx-raiz fx-palco ${classe}${estatico ? ' fx-estatico' : ''}`} role="dialog" aria-modal="true" aria-label={rotulo} onClick={() => fechar.current()}>
      <div class="fx-palco__cena">{children}</div>
      <div class="fx-palco__acoes">
        <button ref={btn} type="button" class="btn btn--secondary fx-palco__btn" onClick={(e) => { e.stopPropagation(); fechar.current(); }}>{botao}</button>
      </div>
    </div>
  );
}
