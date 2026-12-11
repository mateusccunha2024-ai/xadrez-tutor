// Teclado virtual aberto: liga a classe `kb` no <html> (o CSS esconde a barra de baixo
// e cola a caixa de mensagem no teclado). Compara a altura visível com a maior altura
// vista na mesma orientação, pois no Android (adjustResize) o innerHeight também encolhe.

const LIMIAR = 0.8;

function campoEditavel(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file', 'color', 'image'].includes(el.type);
  return (el as HTMLElement).isContentEditable === true;
}

/** Liga a detecção; devolve a função que desliga tudo (sem vazar listeners). */
export function ligarDeteccaoTeclado(win: Window = window): () => void {
  const vv = win.visualViewport;
  if (!vv) return () => {};
  const raiz = win.document.documentElement;
  let base = Math.max(win.innerHeight, vv.height);
  let paisagem = win.innerWidth > win.innerHeight;

  const avaliar = () => {
    const agoraPaisagem = win.innerWidth > win.innerHeight;
    if (agoraPaisagem !== paisagem) { paisagem = agoraPaisagem; base = 0; }
    const editando = campoEditavel(win.document.activeElement);
    // Sem campo em foco a tela está "inteira": atualiza a referência de altura.
    if (!editando || base === 0) base = Math.max(win.innerHeight, vv.height);
    const aberto = editando && vv.height < base * LIMIAR;
    raiz.classList.toggle('kb', aberto);
  };

  vv.addEventListener('resize', avaliar);
  win.addEventListener('focusin', avaliar);
  win.addEventListener('focusout', avaliar);
  avaliar();

  return () => {
    vv.removeEventListener('resize', avaliar);
    win.removeEventListener('focusin', avaliar);
    win.removeEventListener('focusout', avaliar);
    raiz.classList.remove('kb');
  };
}

let desligar: (() => void) | null = null;
if (typeof window !== 'undefined') {
  desligar = ligarDeteccaoTeclado();
  // HMR do Vite: desliga a instância antiga antes de recarregar o módulo.
  (import.meta as ImportMeta & { hot?: { dispose(cb: () => void): void } }).hot?.dispose(() => { desligar?.(); desligar = null; });
}
