/** Minha evolução (Fase P9). Lógica PURA: guarda o melhor valor de cada mês (últimos 12) e compara com o mês anterior. */
export const EVOLUCAO_KEY = 'xt.evolucao';
export interface FotoMes { mes: string; estrelas: number; licoes: number; selos: number }
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const mesDe = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function lerEvolucao(s: KV): FotoMes[] {
  try { const o = JSON.parse(s.getItem(EVOLUCAO_KEY) ?? '[]') as unknown; return Array.isArray(o) ? (o as FotoMes[]).filter((f) => f && typeof f.mes === 'string') : []; } catch { return []; }
}

/** Atualiza a foto do mês (nunca diminui) e mantém 12 meses. */
export function registrarMes(lista: readonly FotoMes[], f: FotoMes): FotoMes[] {
  const atual = lista.find((x) => x.mes === f.mes);
  const nova = atual ? { mes: f.mes, estrelas: Math.max(atual.estrelas, f.estrelas), licoes: Math.max(atual.licoes, f.licoes), selos: Math.max(atual.selos, f.selos) } : f;
  return [...lista.filter((x) => x.mes !== f.mes), nova].sort((a, b) => a.mes.localeCompare(b.mes)).slice(-12);
}

export function gravarMes(s: KV, f: FotoMes): FotoMes[] {
  const l = registrarMes(lerEvolucao(s), f);
  try { s.setItem(EVOLUCAO_KEY, JSON.stringify(l)); } catch { /* sem armazenamento */ }
  return l;
}

/** Frase do professor comparando o mês atual com o anterior. */
export function fraseEvolucao(l: readonly FotoMes[]): string {
  if (l.length < 2) return 'Este é o seu primeiro mês por aqui. Cada estrela conta!';
  const [a, b] = [l[l.length - 2], l[l.length - 1]];
  const d = b.estrelas - a.estrelas;
  return d > 0 ? `Você ganhou ${d} estrela${d === 1 ? '' : 's'} desde o mês passado. Está melhorando!` : 'Mesmo ritmo do mês passado. Uma lição por dia já faz diferença.';
}
