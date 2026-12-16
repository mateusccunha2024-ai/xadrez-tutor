// Barra da partida: rever lances (⏮ ◀ ▶ ⏭, teclado, deslizar), inverter o tabuleiro e compartilhar.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Chess, type Square } from 'chess.js';
import { navegar, posicaoEm, type AcaoNav, type PosicaoVista } from './navLances';
import './controles-partida.css';

export interface Revisao {
  /** Posição antiga sendo vista, ou null = ao vivo. */
  vista: PosicaoVista | null;
  ply: number;
  total: number;
  ir(a: AcaoNav): void;
}

/** Um lance novo (ou desfeito) muda `ucis.length` e a tela volta sozinha para a posição atual. */
export function useRevisao(ucis: readonly string[]): Revisao {
  const total = ucis.length;
  const [st, setSt] = useState<{ ver: number | null; total: number }>({ ver: null, total });
  const ver = st.total === total ? st.ver : null;
  useEffect(() => { setSt((s) => (s.total === total ? s : { ver: null, total })); }, [total]);
  const ir = (a: AcaoNav) => setSt((s) => ({ total, ver: navegar(s.total === total ? s.ver : null, total, a) }));
  const irRef = useRef(ir);
  irRef.current = ir;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"], [role="radiogroup"], [role="dialog"]')) return;
      const a: AcaoNav | undefined = ({ ArrowLeft: 'voltar', ArrowRight: 'avancar', Home: 'inicio', End: 'fim' } as const)[e.key as 'Home'];
      if (!a) return;
      e.preventDefault();
      irRef.current(a);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  return { vista: ver === null ? null : posicaoEm(ucis, ver), ply: ver ?? total, total, ir };
}

/** Deslizar no tabuleiro: direita volta, esquerda avança. Não conta se o toque começa numa peça que dá para arrastar. */
export function DeslizeLances({ rev, fen, orientacao, movable, girado, children }: {
  rev: Revisao; fen: string; orientacao: 'white' | 'black'; movable?: 'white' | 'black' | 'both'; girado?: boolean; children: ComponentChildren;
}) {
  const ini = useRef<{ x: number; y: number; id: number } | null>(null);
  const down = (e: PointerEvent & { currentTarget: HTMLDivElement }) => {
    ini.current = null;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const b = e.currentTarget.querySelector('.board__host')?.getBoundingClientRect();
    if (!b || !b.width || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return;
    if (movable) {
      let f = Math.min(7, Math.floor(((e.clientX - b.left) / b.width) * 8));
      let r = 7 - Math.min(7, Math.floor(((e.clientY - b.top) / b.height) * 8));
      if (orientacao === 'black') { f = 7 - f; r = 7 - r; }
      try {
        const p = new Chess(fen).get(('abcdefgh'[f] + (r + 1)) as Square);
        if (p && (movable === 'both' || p.color === movable[0])) return;
      } catch { return; }
    }
    ini.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const up = (e: PointerEvent & { currentTarget: HTMLDivElement }) => {
    const s = ini.current;
    ini.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    rev.ir(dx > 0 ? 'voltar' : 'avancar');
  };
  return (
    <div class={`cp-deslize${girado ? ' cp-girado' : ''}`} onPointerDownCapture={down} onPointerUpCapture={up} onPointerCancelCapture={() => { ini.current = null; }}>
      {children}
    </div>
  );
}

const D: Record<string, string> = {
  inicio: 'M6 5v14M19 5l-9 7 9 7z',
  voltar: 'M16 5l-9 7 9 7z',
  avancar: 'M8 5l9 7-9 7z',
  fim: 'M18 5v14M5 5l9 7-9 7z',
  inverter: 'M7 20V5M3.5 8.5 7 5l3.5 3.5M17 4v15M13.5 15.5 17 19l3.5-3.5',
  compartilhar: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  girar: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
};
function Ico({ de }: { de: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[de]} /></svg>;
}

async function compartilhar(ucis: readonly string[]): Promise<string> {
  const c = new Chess();
  for (const u of ucis) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const texto = c.pgn();
  try {
    if (navigator.share) { await navigator.share({ text: texto }); return ''; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return '';
  }
  try { await navigator.clipboard.writeText(texto); return 'Lances copiados.'; } catch { return 'Não deu para compartilhar.'; }
}

export function ControlesPartida({ rev, ucis, onInverter, onGirarPecas, compartilhavel = true }: {
  rev: Revisao; ucis: readonly string[]; onInverter(): void;
  /** Só no presencial: girar as peças à mão. */
  onGirarPecas?: () => void;
  compartilhavel?: boolean;
}) {
  const [msg, setMsg] = useState('');
  const b = (de: string, rotulo: string, onClick: () => void, off = false) => (
    <button key={de} type="button" class="cp__b" aria-label={rotulo} title={rotulo} disabled={off} onClick={onClick}><Ico de={de} /></button>
  );
  const noInicio = rev.ply === 0, noFim = !rev.vista;
  return (
    <div class="cp">
      <div class="cp__linha" role="group" aria-label="Lances e tabuleiro">
        <div class="cp__nav">
          {b('inicio', 'Primeira posição', () => rev.ir('inicio'), noInicio)}
          {b('voltar', 'Voltar um lance', () => rev.ir('voltar'), noInicio)}
          {b('avancar', 'Avançar um lance', () => rev.ir('avancar'), noFim)}
          {b('fim', 'Posição atual', () => rev.ir('fim'), noFim)}
        </div>
        <div class="cp__acoes">
          {b('inverter', 'Inverter o tabuleiro', onInverter)}
          {onGirarPecas && b('girar', 'Girar as peças', onGirarPecas)}
          {compartilhavel && b('compartilhar', 'Compartilhar os lances', () => { void compartilhar(ucis).then(setMsg); }, ucis.length === 0)}
        </div>
      </div>
      {rev.vista && (
        <button type="button" class="cp__vivo" onClick={() => rev.ir('fim')}>
          Revendo lance {rev.ply} de {rev.total} · <strong>voltar ao vivo</strong>
        </button>
      )}
      <span class="sr-only" role="status" aria-live="polite">{msg}</span>
      {msg && <p class="cp__msg" aria-hidden="true">{msg}</p>}
    </div>
  );
}
