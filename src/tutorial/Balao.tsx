// Balão do tutorial com spotlight no elemento real. Carregado sob demanda pelo Host.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Mascot } from '../ui';
import { COACH_NAME } from '../coach';
import { useVoltar } from '../platform/voltar';
import { GUIAS } from './guias';
import { andar, posicaoBalao, type Caixa, type GuiaId } from './logica';
import './tutorial.css';

function acharAlvo(sels: readonly string[] | undefined): HTMLElement | null {
  for (const s of sels ?? []) {
    const el = document.querySelector<HTMLElement>(s);
    if (el && el.getClientRects().length && el.getBoundingClientRect().width > 1) return el;
  }
  return null;
}

export default function Balao({ ids, onFim }: { ids: GuiaId[]; onFim: () => void }) {
  const passos = ids.flatMap((id) => GUIAS[id].passos);
  const [i, setI] = useState(0);
  const passo = passos[i];
  const ref = useRef<HTMLDivElement>(null);
  const [alvo, setAlvo] = useState<Caixa | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useVoltar(onFim);

  useLayoutEffect(() => {
    let el: HTMLElement | null = null;
    const medir = () => {
      if (!el?.isConnected) { el = acharAlvo(passo.alvos); el?.scrollIntoView({ block: 'nearest' }); } // a tela pode ainda estar carregando
      const r = el?.getBoundingClientRect();
      const c = r ? { left: r.left - 4, top: r.top - 4, width: r.width + 8, height: r.height + 8 } : null;
      setAlvo(c);
      const b = ref.current;
      if (b) setPos(posicaoBalao(c, { w: b.offsetWidth, h: b.offsetHeight }, { w: document.documentElement.clientWidth, h: window.innerHeight }));
    };
    medir();
    const t = window.setInterval(medir, 350); // acompanha a animação de entrada e conteúdo que chega depois
    window.addEventListener('resize', medir);
    window.addEventListener('scroll', medir, true);
    return () => { clearInterval(t); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
  }, [i]);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const teclas = (e: KeyboardEvent) => {
      e.stopPropagation(); // atalhos do app (teclas 0–9) não trocam de tela por trás do balão
      if (e.key === 'Escape') { e.preventDefault(); onFim(); return; }
      if (e.key !== 'Tab') return;
      const fs = Array.from(ref.current?.querySelectorAll<HTMLElement>('button') ?? []);
      if (!fs.length) return;
      const k = fs.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      fs[(k + (e.shiftKey ? -1 : 1) + fs.length) % fs.length].focus();
    };
    document.addEventListener('keydown', teclas, true);
    return () => { document.removeEventListener('keydown', teclas, true); antes?.focus?.({ preventScroll: true }); };
  }, []);

  const posto = pos !== null;
  useEffect(() => { if (posto) ref.current?.querySelector<HTMLElement>('.tut__sim')?.focus({ preventScroll: true }); }, [posto, i]);

  const ir = (d: 1 | -1) => { const n = andar(i, d, passos.length); if (n === null) onFim(); else setI(n); };
  const ultimo = i === passos.length - 1;

  return (
    <div class={`tut${alvo ? '' : ' tut--centro'}`}>
      {alvo && <div class="tut__luz" aria-hidden="true" style={{ left: alvo.left, top: alvo.top, width: alvo.width, height: alvo.height }} />}
      <div ref={ref} class="tut__balao" role="dialog" aria-modal="true" aria-labelledby="tut-t" aria-describedby="tut-x" style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}>
        <div class="tut__topo">
          <Mascot size={52} estado={ultimo ? 'comemorando' : 'apontando'} decorative />
          <div class="tut__cab">
            <small>{COACH_NAME}{passos.length > 1 ? ` · ${i + 1} de ${passos.length}` : ''}</small>
            <h2 id="tut-t">{passo.titulo}</h2>
          </div>
        </div>
        <p id="tut-x" aria-live="polite">{passo.texto}</p>
        <div class="tut__acoes">
          {!ultimo && <button type="button" class="tut__pular" onClick={onFim}>{ids[0] === 'tour' ? 'Pular tutorial' : 'Fechar'}</button>}
          {i > 0 && <button type="button" class="tut__volta" onClick={() => ir(-1)}>Voltar</button>}
          <button type="button" class="tut__sim" onClick={() => ir(1)}>{ultimo ? 'Entendi' : 'Próximo'}</button>
        </div>
      </div>
    </div>
  );
}
