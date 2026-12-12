/**
 * Repete `fn` a cada `msVisivel` com o app na tela e a cada `msOculto` em segundo plano
 * (`msOculto` = 0 pausa). Ao voltar para a tela roda na hora. Poupa bateria e pedidos ao servidor.
 */
export function repetirVisivel(fn: () => void, msVisivel: number, msOculto: number): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  let vivo = true;
  const oculto = () => typeof document !== 'undefined' && document.hidden;
  const agendar = () => {
    clearTimeout(t);
    if (!vivo) return;
    const ms = oculto() ? msOculto : msVisivel;
    if (ms > 0) t = setTimeout(() => { fn(); agendar(); }, ms);
  };
  const aoMudar = () => { if (!oculto()) fn(); agendar(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', aoMudar);
  agendar();
  return () => { vivo = false; clearTimeout(t); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', aoMudar); };
}
