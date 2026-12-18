// Coleções com bônus: estado de cada marco a partir do inventário. O servidor confere tudo de novo ao pegar.
import { itensDaColecao, marcosDe } from '../../../server/src/economia/conjuntos';

export type EstadoMarco = 'pego' | 'pronto' | 'falta';
export interface MarcoTela { n: number; qtd: number; gold: number; exclusivo: boolean; estado: EstadoMarco; faltam: number }

/** Quantos itens da coleção estão no inventário. */
export const progressoColecao = (col: string, inventario: readonly string[]): number => {
  const inv = new Set(inventario);
  return itensDaColecao(col).filter((id) => inv.has(id)).length;
};
export const totalColecao = (col: string): number => itensDaColecao(col).length;

/** Os 3 marcos com o estado de cada um. `feitos` = quantos já foram pegos (vem do servidor). */
export function marcosTela(col: string, inventario: readonly string[], feitos: number): MarcoTela[] {
  const tem = progressoColecao(col, inventario);
  return marcosDe(col).map((m, n) => ({
    n, qtd: m.qtd, gold: m.gold, exclusivo: m.exclusivo,
    estado: n < feitos ? 'pego' : tem >= m.qtd ? 'pronto' : 'falta',
    faltam: Math.max(0, m.qtd - tem),
  }));
}

/** Quantos prêmios estão prontos para pegar (para marcar o filtro da coleção). */
export const prontosDe = (col: string, inventario: readonly string[], feitos: number): number =>
  marcosTela(col, inventario, feitos).filter((m) => m.estado === 'pronto').length;
