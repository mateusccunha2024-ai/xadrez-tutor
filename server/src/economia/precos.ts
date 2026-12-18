// Histórico de preço do Leilão: média, mínimo, máximo e média de cada um dos últimos 7 dias, por item.
export const DIA_MS = 86_400_000;
export const DIAS_HISTORICO = 7;

export interface Venda { itemId: string; preco: number; fim: number }
export interface ResumoPreco {
  media: number;
  vendas: number;
  min: number;
  max: number;
  /** Média de cada dia, do mais antigo (6 dias atrás) ao de hoje; null quando não houve venda. */
  dias: (number | null)[];
}

/** Resume as vendas dos últimos 7 dias. Vendas mais velhas ou "do futuro" ficam de fora. */
export function resumoPrecos(vendas: Iterable<Venda>, agora: number): Record<string, ResumoPreco> {
  const porItem = new Map<string, { total: number; vendas: number; min: number; max: number; dias: { t: number; n: number }[] }>();
  for (const v of vendas) {
    const idade = agora - v.fim;
    if (!(idade >= 0) || idade > DIAS_HISTORICO * DIA_MS || !Number.isFinite(v.preco)) continue;
    const dia = DIAS_HISTORICO - 1 - Math.min(DIAS_HISTORICO - 1, Math.floor(idade / DIA_MS));
    let s = porItem.get(v.itemId);
    if (!s) { s = { total: 0, vendas: 0, min: Infinity, max: -Infinity, dias: Array.from({ length: DIAS_HISTORICO }, () => ({ t: 0, n: 0 })) }; porItem.set(v.itemId, s); }
    s.total += v.preco; s.vendas++;
    s.min = Math.min(s.min, v.preco); s.max = Math.max(s.max, v.preco);
    s.dias[dia].t += v.preco; s.dias[dia].n++;
  }
  return Object.fromEntries([...porItem].map(([id, s]) => [id, {
    media: Math.round(s.total / s.vendas), vendas: s.vendas, min: s.min, max: s.max,
    dias: s.dias.map((d) => (d.n ? Math.round(d.t / d.n) : null)),
  }]));
}
