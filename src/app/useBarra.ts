import { useEffect, useState } from 'preact/hooks';
import { getSettings } from '../platform/settings';
import { separarBarra } from '../platform/tela';

/** Itens da barra na ordem escolhida em Configurações; muda na hora ao salvar. */
export function useBarra<T extends { key: string }>(itens: T[]): { naBarra: T[]; noMais: T[] } {
  const [barra, setBarra] = useState(getSettings().get().tela.barra);
  useEffect(() => getSettings().subscribe(() => setBarra(getSettings().get().tela.barra)), []);
  return separarBarra(itens, barra);
}
