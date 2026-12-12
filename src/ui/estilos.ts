// Estilos visuais do app: mudam fonte, cantos, sombras, botões e cartões (estilos.css).
// As cores continuam vindo do tema (themes.ts). Escolher um estilo sugere o tema que combina com ele.
import type { ThemeId } from './themes';

export type EstiloId = 'classico' | 'clube' | 'recreio' | 'estudio' | 'solido';

export interface Estilo {
  id: EstiloId;
  nome: string;
  descricao: string;
  /** Tema de cores aplicado junto ao escolher o estilo (null = mantém o tema atual). */
  temaPar: ThemeId | null;
}

export const ESTILOS: Estilo[] = [
  { id: 'classico', nome: 'Clássico', descricao: 'O visual de sempre do Metchess', temaPar: null },
  { id: 'clube', nome: 'Clube', descricao: 'Escuro e elegante, com detalhes dourados', temaPar: 'clube' },
  { id: 'recreio', nome: 'Recreio', descricao: 'Colorido e divertido, para aprender brincando', temaPar: 'recreio' },
  { id: 'estudio', nome: 'Estúdio', descricao: 'Claro, limpo e moderno', temaPar: 'estudio' },
  { id: 'solido', nome: 'Sólido', descricao: 'Sóbrio, centralizado e firme', temaPar: 'grafite' },
];

export const DEFAULT_ESTILO: EstiloId = 'classico';

export function isEstiloId(v: unknown): v is EstiloId {
  return typeof v === 'string' && ESTILOS.some((e) => e.id === v);
}

export function getEstilo(id: string | undefined | null): Estilo {
  return ESTILOS.find((e) => e.id === id) ?? ESTILOS[0];
}

/** Marca o estilo na raiz da página (html[data-estilo]); o CSS faz o resto. */
export function aplicarEstilo(id: string | undefined | null, doc: Document = document): Estilo {
  const e = getEstilo(id);
  doc.documentElement.dataset.estilo = e.id;
  return e;
}
