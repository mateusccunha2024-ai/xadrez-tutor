// Combo no puzzle: medidor "COMBO xN", onda de choque na casa do lance e "PERFEITO!" com brilho nas bordas.
// Tudo é overlay (irmão do chessground ou fixo na tela), nunca anima o elemento do tabuleiro. Não bloqueia toque.
import { createPortal } from 'preact/compat';
import { useState } from 'preact/hooks';
import { squarePos } from '../board-logic';
import { efeitosPermitidos } from '../motion';
import { COMBO_SEGMENTOS, segmentosCombo } from './comboLogica';
import './fx.css';

/** Medidor pequeno (a partir de 2 seguidos). `quase` = acabou de zerar. */
export function ComboMedidor({ n, quase }: { n: number; quase?: boolean }) {
  if (quase) return <span class="fx-raiz fx-combo fx-combo--quase" role="status">quase! combo zerado</span>;
  if (n < 2) return null;
  const on = segmentosCombo(n);
  return (
    <span class="fx-raiz fx-combo" role="status" aria-label={`Combo: ${n} acertos seguidos`}>
      <span class="fx-combo__t" aria-hidden="true">COMBO <b key={n} class="fx-combo__x">x{n}</b></span>
      <span class="fx-combo__segs" aria-hidden="true">
        {Array.from({ length: COMBO_SEGMENTOS }, (_, i) => <i key={`${n}-${i}`} class={`fx-cseg${i < on ? ' fx-cseg--on' : ''}${i < on && on === COMBO_SEGMENTOS && i === COMBO_SEGMENTOS - 1 ? ' fx-cseg--ouro' : ''}`} />)}
      </span>
    </span>
  );
}

/** Onda de choque na casa (dentro do .board, por cima das peças). Sem casa: centro do tabuleiro. */
export function OndaCasa({ casa, orientacao }: { casa?: string; orientacao: 'white' | 'black' }) {
  const [estatico] = useState(() => !efeitosPermitidos());
  if (estatico) return null;
  const p = casa && /^[a-h][1-8]$/.test(casa) ? squarePos(casa, orientacao) : { left: 43.75, top: 43.75 };
  return (
    <span class="fx-raiz fx-onda-wrap" style={{ left: `${p.left}%`, top: `${p.top}%` }} aria-hidden="true">
      <i class="fx-onda" />
      <i class="fx-onda fx-onda--2" />
    </span>
  );
}

/** "PERFEITO!" caindo sobre o tabuleiro (dentro do .board) + brilho verde nas bordas da tela. */
export function Perfeito() {
  const [estatico] = useState(() => !efeitosPermitidos());
  return (
    <>
      <span class={`fx-raiz fx-perfeito${estatico ? ' fx-estatico' : ''}`} aria-hidden="true"><b>PERFEITO!</b></span>
      {typeof document !== 'undefined' && createPortal(<div class={`fx-raiz fx-borda${estatico ? ' fx-estatico' : ''}`} aria-hidden="true" />, document.body)}
    </>
  );
}

/** "Lance brilhante!!" ou "Caminho do mate!" sobre o tabuleiro (dentro do .board), com onda na casa e brilho azul nas bordas. */
export function LanceDestaque({ tipo, casa, orientacao }: { tipo: 'brilhante' | 'mate'; casa?: string; orientacao: 'white' | 'black' }) {
  const [estatico] = useState(() => !efeitosPermitidos());
  const texto = tipo === 'brilhante' ? 'Lance brilhante!!' : 'Caminho do mate!';
  return (
    <>
      <OndaCasa casa={casa} orientacao={orientacao} />
      <span class={`fx-raiz fx-perfeito fx-destaque fx-destaque--${tipo}${estatico ? ' fx-estatico' : ''}`} role="status" aria-label={texto}><b aria-hidden="true">{tipo === 'brilhante' && <i class="fx-destaque__ico">!!</i>}{texto}</b></span>
      {typeof document !== 'undefined' && createPortal(<div class={`fx-raiz fx-borda fx-borda--destaque${estatico ? ' fx-estatico' : ''}`} aria-hidden="true" />, document.body)}
    </>
  );
}
