// Número que sobe contando até o valor novo. Uso: <Contador valor={xp} /> (aceita class e sufixo).
// Sem animações (ou sem mudança), mostra o valor direto. Só troca texto; não anima layout.
import { useEffect, useRef, useState } from 'preact/hooks';
import { duracaoContagem, efeitosPermitidos, valorContado } from './motion';

export function Contador({ valor, sufixo = '', class: cls }: { valor: number; sufixo?: string; class?: string }) {
  const [mostra, setMostra] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    const de = atual.current;
    const dur = duracaoContagem(de, valor);
    if (dur === 0 || !efeitosPermitidos()) { atual.current = valor; setMostra(valor); return; }
    let raf = 0;
    const ini = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - ini) / dur);
      const v = valorContado(de, valor, t);
      atual.current = v;
      setMostra(v);
      if (t < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <span class={cls}>{mostra}{sufixo}</span>;
}
