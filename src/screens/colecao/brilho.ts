// "Raros brilhando na Coleção": quais itens recebem brilho na grade e quais aparecem com o selo "Novo!".
// O brilho em si é CSS (colecao.css); aqui fica a regra, para testar sem tela.
import type { RaridadeSkin } from '../../../server/src/economia/skins';

/** Nível de brilho por raridade: 0 nada, 1 reflexo, 2 reflexo + borda pulsando, 3 tudo isso + faíscas. */
export const BRILHO: Record<RaridadeSkin, 0 | 1 | 2 | 3> = { comum: 0, raro: 0, epico: 1, mitico: 2, lendario: 3 };

/** Atraso do reflexo de cada item (s), para os brilhos não passarem todos juntos. */
export const atrasoBrilho = (i: number) => ((i * 37) % 50) / 10;

const chave = (conta: string | null | undefined) => `colecao:vistos:${conta || 'local'}`;
const MAX = 2000;

/** Itens que a pessoa já viu na Coleção neste aparelho; null na primeira visita (aí nada aparece como novo). */
export function lerVistosColecao(conta: string | null | undefined, s: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): Set<string> | null {
  try {
    const t = s?.getItem(chave(conta));
    if (t == null) return null;
    const v = JSON.parse(t);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}

/** Junta o inventário atual ao que já foi visto. */
export function marcarVistosColecao(conta: string | null | undefined, inventario: readonly string[], s: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): void {
  if (!s) return;
  const antes = lerVistosColecao(conta, s) ?? new Set<string>();
  const todos = [...antes, ...inventario.filter((id) => !antes.has(id))].slice(-MAX);
  try { s.setItem(chave(conta), JSON.stringify(todos)); } catch { /* sem armazenamento */ }
}

/** Itens do inventário que não estavam entre os vistos ao abrir a tela. */
export function itensNovos(inventario: readonly string[], vistos: ReadonlySet<string> | null): Set<string> {
  if (!vistos) return new Set();
  return new Set(inventario.filter((id) => !vistos.has(id)));
}
