import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { msgErro } from './api';

export const dataHora = (t: number | null | undefined): string => (t ? new Date(t).toLocaleString('pt-BR') : '—');
export function quando(t: number | null | undefined): string {
  if (!t) return 'nunca';
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 2 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
}
/** ms -> valor de <input type="datetime-local"> (horário local). */
export const paraInputData = (t: number): string => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60_000); return d.toISOString().slice(0, 16); };
export const deInputData = (v: string): number | null => { const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null; };

/** Carrega dados ao montar/ao mudar `deps`; devolve estado e recarregar. */
export function useCarga<T>(f: () => Promise<T>, deps: unknown[]): { dados: T | null; erro: string; carregando: boolean; recarregar(): void } {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [n, setN] = useState(0);
  const chave = JSON.stringify(deps);
  const ultima = useRef(chave);
  useEffect(() => {
    let vivo = true;
    if (ultima.current !== chave) { ultima.current = chave; setDados(null); setErro(''); }
    setCarregando(true);
    f().then((d) => { if (vivo) { setDados(d); setErro(''); } }).catch((x) => { if (vivo) setErro(msgErro(x)); }).finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [...deps, n]);
  return { dados, erro, carregando, recarregar: () => setN((v) => v + 1) };
}

export function Aviso({ erro, ok }: { erro?: string; ok?: string }) {
  return (
    <>
      {erro && <p class="msg msg--erro" role="alert">{erro}</p>}
      {ok && <p class="msg msg--ok" role="status">{ok}</p>}
    </>
  );
}

export function Cartao({ titulo, children, id }: { titulo: string; children: ComponentChildren; id?: string }) {
  return (
    <section class="cartao" aria-labelledby={id ? `${id}-t` : undefined}>
      <h2 id={id ? `${id}-t` : undefined}>{titulo}</h2>
      {children}
    </section>
  );
}

export function Campo({ rotulo, children, dica }: { rotulo: string; children: ComponentChildren; dica?: string }) {
  return <label class="campo"><span>{rotulo}</span>{children}{dica && <small>{dica}</small>}</label>;
}

export function Botao({ children, onClick, tipo = 'button', variante = 'padrao', desabilitado, rotulo }: {
  children: ComponentChildren; onClick?: () => void; tipo?: 'button' | 'submit'; variante?: 'padrao' | 'sec' | 'perigo'; desabilitado?: boolean; rotulo?: string;
}) {
  return <button type={tipo} class={`btn btn--${variante}`} onClick={onClick} disabled={desabilitado} aria-label={rotulo}>{children}</button>;
}

export interface PedidoConfirmacao { titulo: string; texto: string; confirmar: string; acao(): void | Promise<void> }

/** Diálogo de confirmação acessível: foco entra no botão Cancelar, Esc cancela, Tab fica preso. */
export function Confirmacao({ pedido, onFechar }: { pedido: PedidoConfirmacao | null; onFechar(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!pedido) return;
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('[data-cancelar]')?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onFechar(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const bs = [...ref.current.querySelectorAll<HTMLElement>('button:not([disabled])')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); bs[bs.length - 1].focus(); }
      else if (!e.shiftKey && i === bs.length - 1) { e.preventDefault(); bs[0].focus(); }
    };
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); anterior?.focus?.(); };
  }, [pedido]);
  if (!pedido) return null;
  return (
    <div class="veu" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div class="dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d" ref={ref}>
        <h2 id="dlg-t">{pedido.titulo}</h2>
        <p id="dlg-d">{pedido.texto}</p>
        <div class="linha linha--fim">
          <button type="button" class="btn btn--sec" data-cancelar onClick={onFechar}>Cancelar</button>
          <button type="button" class="btn btn--perigo" disabled={ocupado} onClick={async () => { setOcupado(true); try { await pedido.acao(); } finally { setOcupado(false); onFechar(); } }}>{pedido.confirmar}</button>
        </div>
      </div>
    </div>
  );
}
