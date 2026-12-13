import { useRef, useState } from 'preact/hooks';
import { navItems } from '../../app/routes';
import { barraPadrao, lerTela, mover, mudarTela, type Barra } from '../../platform/tela';
import './barraNav.css';

const nome = (k: string) => navItems.find((n) => n.key === k)?.label ?? k;

/** Marcar, reordenar (arrastando pela alça ou com as setas) e mandar itens para o "Mais". Só vale ao salvar. */
export default function BarraNav() {
  const [b, setB] = useState<Barra>(() => lerTela().barra);
  const [msg, setMsg] = useState('');
  const lista = useRef<HTMLUListElement>(null);
  const arrastando = useRef<number | null>(null);

  const mudar = (novo: Barra) => { setB(novo); setMsg(''); };
  const trocar = (de: number, para: number) => mudar({ ...b, ordem: mover(b.ordem, de, para) });

  function mexer(e: PointerEvent) {
    const de = arrastando.current;
    if (de === null || !lista.current) return;
    const linhas = [...lista.current.children].map((l) => l.getBoundingClientRect());
    const para = linhas.findIndex((r) => e.clientY >= r.top && e.clientY <= r.bottom);
    if (para >= 0 && para !== de) { arrastando.current = para; trocar(de, para); }
  }
  const soltar = () => { arrastando.current = null; };

  return (
    <div class="stack" style={{ gap: 'var(--s-2)' }}>
      <small style={{ color: 'var(--text-muted)' }}>Desmarque para mandar ao “Mais”. Arraste pela alça ou use as setas.</small>
      <ul class="bn-ed" ref={lista} onPointerMove={mexer} onPointerUp={soltar} onPointerCancel={soltar}>
        {b.ordem.map((k, i) => (
          <li key={k} class="bn-ed__item">
            <span class="bn-ed__alca" aria-hidden="true" onPointerDown={(e) => { arrastando.current = i; lista.current?.setPointerCapture(e.pointerId); }}>≡</span>
            <label class="bn-ed__nome">
              <input type="checkbox" checked={!b.fora.includes(k)} disabled={k === 'home'}
                onChange={(e) => mudar({ ...b, fora: (e.target as HTMLInputElement).checked ? b.fora.filter((x) => x !== k) : [...b.fora, k] })} />
              {nome(k)}
            </label>
            <button type="button" class="chipbtn" aria-label={`Subir ${nome(k)}`} disabled={i === 0} onClick={() => trocar(i, i - 1)}>↑</button>
            <button type="button" class="chipbtn" aria-label={`Descer ${nome(k)}`} disabled={i === b.ordem.length - 1} onClick={() => trocar(i, i + 1)}>↓</button>
          </li>
        ))}
      </ul>
      <button type="button" class="btn btn--primary btn--sm" onClick={() => { mudarTela({ barra: b }); setMsg('Barra salva.'); }}>Salvar</button>
      <button type="button" class="btn btn--secondary btn--sm" onClick={() => mudar(lerTela().barra)}>Cancelar</button>
      <button type="button" class="btn btn--ghost btn--sm" onClick={() => mudar(barraPadrao())}>Restaurar padrão</button>
      {msg && <div class="pf-note" role="status">{msg}</div>}
    </div>
  );
}
