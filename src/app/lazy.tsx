import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';

type Carregar = () => Promise<{ default: ComponentType }>;

/**
 * Tela carregada sob demanda: o código dela só baixa (e é lido pelo celular) quando a rota abre.
 * Deixa a abertura do app mais leve em aparelho fraco. Guarda o módulo depois da 1ª vez.
 * `precarregar()` baixa antes, sem mostrar nada (usado nas abas da barra, com o app parado).
 */
export function lazyTela(carregar: Carregar): ComponentType & { precarregar: () => Promise<unknown> } {
  let modulo: ComponentType | null = null;
  let promessa: Promise<ComponentType> | null = null;
  const buscar = () => (promessa ??= carregar().then((m) => (modulo = m.default)).catch((e) => { promessa = null; throw e; }));
  function Tela() {
    const [C, setC] = useState<ComponentType | null>(() => modulo);
    const [erro, setErro] = useState(false);
    useEffect(() => {
      if (C) return;
      let vivo = true;
      buscar().then((m) => vivo && setC(() => m)).catch(() => vivo && setErro(true));
      return () => { vivo = false; };
    }, []);
    if (C) return <C />;
    if (erro) return <p class="xt-carregando" role="alert">Não deu para abrir esta tela. <button type="button" onClick={() => location.reload()}>Tentar de novo</button></p>;
    return <div class="xt-carregando" aria-busy="true" aria-label="Carregando" />;
  }
  return Object.assign(Tela, { precarregar: buscar });
}
