// Histórico de preço do Leilão: tendência e barras a partir das médias por dia que o servidor manda.
export type Tendencia = 'sobe' | 'desce' | 'estavel';

/** Compara a média dos 3 últimos dias com a dos dias antes. Sem venda nos dois lados, não diz nada. */
export function tendencia(dias: readonly (number | null)[] | undefined): Tendencia | null {
  if (!dias || dias.length < 4) return null;
  const media = (xs: readonly (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const antes = media(dias.slice(0, -3));
  const agora = media(dias.slice(-3));
  if (antes === null || agora === null || antes <= 0) return null;
  const d = (agora - antes) / antes;
  return d >= 0.05 ? 'sobe' : d <= -0.05 ? 'desce' : 'estavel';
}

export const TEXTO_TENDENCIA: Record<Tendencia, string> = { sobe: 'subindo', desce: 'caindo', estavel: 'estável' };
export const SETA_TENDENCIA: Record<Tendencia, string> = { sobe: '▲', desce: '▼', estavel: '▬' };

/** Altura de cada barra (0 a 1) pelo maior preço da semana; dia sem venda vira null. */
export function alturas(dias: readonly (number | null)[]): (number | null)[] {
  const mx = Math.max(0, ...dias.filter((x): x is number => x !== null));
  return dias.map((d) => (d === null ? null : mx > 0 ? Math.max(0.08, d / mx) : 0.08));
}

/** Nome curto do dia: "hoje", "ontem" ou "há N dias", com o índice 0 = o mais antigo de 7. */
export function nomeDia(i: number, total = 7): string {
  const atras = total - 1 - i;
  return atras === 0 ? 'hoje' : atras === 1 ? 'ontem' : `há ${atras} dias`;
}
