import { useEffect, useRef, useState } from 'preact/hooks';
import './popup.css';
import { avatarDe, tituloPopup, type Popup } from '../../social/popup';
import { Avatar } from './ui';
import { useVoltar } from '../../platform/voltar';

export const POPUP_MS = 4000;
/** Arrastar para cima além disto (px) fecha. */
const ARRASTE = 24;

/** Desce do topo, some sozinho, fecha arrastando para cima e abre o chat ao tocar. */
export function MsgPopup({ popup, onFechar }: { popup: Popup; onFechar(): void }) {
  const [dy, setDy] = useState(0);
  const inicio = useRef<number | null>(null);
  const arrastou = useRef(false);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useVoltar(() => fechar.current());
  useEffect(() => {
    const t = setTimeout(() => fechar.current(), POPUP_MS);
    return () => clearTimeout(t);
  }, [popup]); // mensagem nova reinicia a contagem

  const soltar = (cancelou = false) => {
    inicio.current = null;
    if (!cancelou && dy < -ARRASTE) fechar.current(); else setDy(0);
  };
  return (
    <div class="msgpop-wrap" role="status">
      <button type="button" class="msgpop" style={dy ? { transform: `translateY(${dy}px)` } : undefined}
        onPointerDown={(e) => { inicio.current = e.clientY; arrastou.current = false; e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => {
          if (inicio.current === null) return;
          const d = Math.min(0, e.clientY - inicio.current);
          if (d < -6) arrastou.current = true;
          setDy(d);
        }}
        onPointerUp={() => soltar()} onPointerCancel={() => soltar(true)}
        onClick={() => {
          if (arrastou.current) return;
          location.hash = `#/amigos?c=${encodeURIComponent(popup.conversa)}`;
          fechar.current();
        }}>
        <Avatar key={popup.de} nome={popup.quem} tam={40} avatar={avatarDe(popup.de)} contaId={popup.de} />
        <span class="msgpop__txt">
          <b>{tituloPopup(popup)}</b>
          <span>{popup.previa}</span>
        </span>
      </button>
    </div>
  );
}
