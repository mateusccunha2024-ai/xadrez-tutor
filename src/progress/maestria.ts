/**
 * Maestria por trilha (Progressão, Etapa 1): selos Bronze, Prata e Ouro na Biblioteca da Escola.
 * Lógica PURA. Meta curta e visível ("faltam 2 lições para Prata"), sem prazo, sem perda: o selo nunca cai.
 *
 * Bronze = metade das lições da trilha concluídas; Prata = todas concluídas; Ouro = todas com 3 estrelas;
 * Diamante (P8) = Ouro e todas vencidas no modo desafio (sem seta de ajuda e sem erro).
 */
export type Selo = 'nenhum' | 'bronze' | 'prata' | 'ouro' | 'diamante';
export const SELO_NOME: Record<Exclude<Selo, 'nenhum'>, string> = { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro', diamante: 'Diamante' };
const ORDEM: Selo[] = ['nenhum', 'bronze', 'prata', 'ouro', 'diamante'];

export interface Maestria {
  selo: Selo;
  feitas: number;
  perfeitas: number;
  total: number;
  /** 0–100: progresso até o PRÓXIMO selo (100 quando já é Diamante). */
  pct: number;
  /** Próximo selo e quantas lições faltam. Nulo quando já é Diamante. */
  desafios: number;
  proximo: { selo: Exclude<Selo, 'nenhum'>; faltam: number } | null;
}

/** `estrelas`: estrelas (0–3) de cada lição da trilha; `desafio`: lição vencida no modo desafio (mesma ordem). */
export function maestria(estrelas: readonly number[], desafio: readonly boolean[] = []): Maestria {
  const total = estrelas.length;
  const feitas = estrelas.filter((n) => n > 0).length;
  const perfeitas = estrelas.filter((n) => n >= 3).length;
  const desafios = estrelas.filter((_, i) => desafio[i] === true).length;
  if (total === 0) return { selo: 'nenhum', feitas: 0, perfeitas: 0, desafios: 0, total: 0, pct: 0, proximo: null };
  const meio = Math.ceil(total / 2);
  const pct = (a: number, b: number) => Math.max(0, Math.min(100, Math.round((a / Math.max(1, b)) * 100)));
  if (perfeitas >= total && desafios >= total) return { selo: 'diamante', feitas, perfeitas, desafios, total, pct: 100, proximo: null };
  if (perfeitas >= total) return { selo: 'ouro', feitas, perfeitas, desafios, total, pct: pct(desafios, total), proximo: { selo: 'diamante', faltam: total - desafios } };
  if (feitas >= total) return { selo: 'prata', feitas, perfeitas, desafios, total, pct: pct(perfeitas, total), proximo: { selo: 'ouro', faltam: total - perfeitas } };
  if (feitas >= meio) return { selo: 'bronze', feitas, perfeitas, desafios, total, pct: pct(feitas - meio, total - meio), proximo: { selo: 'prata', faltam: total - feitas } };
  return { selo: 'nenhum', feitas, perfeitas, desafios, total, pct: pct(feitas, meio), proximo: { selo: 'bronze', faltam: meio - feitas } };
}

/** Frase curta da próxima meta, sem pressão. */
export function textoMeta(m: Maestria): string {
  if (!m.proximo) return m.total ? 'Selo Diamante: trilha dominada!' : '';
  const { selo, faltam } = m.proximo;
  const f = faltam === 1 ? 'Falta 1 lição' : `Faltam ${faltam} lições`;
  if (selo === 'diamante') return `Ouro! ${f} no modo desafio para o Diamante`;
  return selo === 'ouro' ? `${f} com 3 estrelas para o Ouro` : `${f} para o selo ${SELO_NOME[selo]}`;
}

/** Selo novo conquistado entre dois estados (para comemorar uma vez). */
export function seloGanho(antes: Maestria, depois: Maestria): Exclude<Selo, 'nenhum'> | null {
  return depois.selo !== 'nenhum' && ORDEM.indexOf(depois.selo) > ORDEM.indexOf(antes.selo) ? depois.selo : null;
}

/** Texto do marco para contar aos amigos (Fase P7). Só sai se o aluno tocar em compartilhar. */
export const textoMarco = (selo: string, trilha: string): string =>
  `Ganhei o selo ${selo} na trilha ${trilha} da Escola do Metchess! ♟️`;
