// Aula de hoje com progresso: marca cada item feito no dia e fecha o dia com uma prévia de amanhã.
// Mecanismo: loop de hábito (gatilho = card do Início, ação = itens curtos, recompensa = "dia fechado")
// e curiosidade em aberto (prévia de amanhã). Lógica pura; o KV é injetado.

export type TipoAula = 'revisao' | 'puzzles' | 'licao' | 'partida';
export const AULA_KEY = 'xt.aulaHoje';
/** Quantos puzzles fecham o item "puzzles" da aula. */
export const PUZZLES_DA_AULA = 3;

export interface AulaEstado {
  dia: string;
  feitos: TipoAula[];
  puzzles: number;
  /** Já mostrou a comemoração de "dia fechado" hoje. */
  comemorou: boolean;
}

interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const diaDe = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const TIPOS: readonly TipoAula[] = ['revisao', 'puzzles', 'licao', 'partida'];

export function lerAula(store: KV, agora: Date): AulaEstado {
  const dia = diaDe(agora);
  try {
    const raw = JSON.parse(store.getItem(AULA_KEY) ?? 'null') as Partial<AulaEstado> | null;
    if (raw && raw.dia === dia) {
      return {
        dia,
        feitos: Array.isArray(raw.feitos) ? raw.feitos.filter((t): t is TipoAula => TIPOS.includes(t as TipoAula)) : [],
        puzzles: typeof raw.puzzles === 'number' ? raw.puzzles : 0,
        comemorou: raw.comemorou === true,
      };
    }
  } catch { /* corrompido: começa o dia do zero */ }
  return { dia, feitos: [], puzzles: 0, comemorou: false };
}

/** Marca uma atividade. Puzzles só contam como feitos depois de PUZZLES_DA_AULA acertos ou tentativas. */
export function marcar(e: AulaEstado, tipo: TipoAula): AulaEstado {
  if (tipo === 'puzzles') {
    const puzzles = e.puzzles + 1;
    const feitos = puzzles >= PUZZLES_DA_AULA && !e.feitos.includes('puzzles') ? [...e.feitos, 'puzzles' as const] : e.feitos;
    return { ...e, puzzles, feitos };
  }
  return e.feitos.includes(tipo) ? e : { ...e, feitos: [...e.feitos, tipo] };
}

/** O dia fecha quando todos os itens que a aula de hoje pediu estão feitos. */
export function diaFechado(e: AulaEstado, pedidos: readonly TipoAula[]): boolean {
  return pedidos.length > 0 && pedidos.every((t) => e.feitos.includes(t));
}

export function feitosDe(e: AulaEstado, pedidos: readonly TipoAula[]): number {
  return pedidos.filter((t) => e.feitos.includes(t)).length;
}

/** Prévia de amanhã: quantas posições vencem até o fim de amanhã (a revisão espaçada já decide isso). */
export function previaAmanha(vencimentos: readonly number[], agora: Date): string {
  const fim = new Date(agora);
  fim.setHours(0, 0, 0, 0);
  fim.setDate(fim.getDate() + 2);
  const n = vencimentos.filter((d) => d < fim.getTime()).length;
  if (n === 0) return 'Amanhã tem puzzles novos do seu tema mais fraco.';
  return `Amanhã ${n === 1 ? 'volta 1 posição' : `voltam ${n} posições`} que você errou. Hora da vingança!`;
}

/** Registra no aparelho (localStorage) e avisa a tela. Falhas de armazenamento não travam o treino. */
export function marcarAula(tipo: TipoAula, agora: Date = new Date()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const e = marcar(lerAula(localStorage, agora), tipo);
    localStorage.setItem(AULA_KEY, JSON.stringify(e));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('xt:aula'));
  } catch { /* sem armazenamento */ }
}

export function marcarComemorou(store: KV, agora: Date): void {
  store.setItem(AULA_KEY, JSON.stringify({ ...lerAula(store, agora), comemorou: true }));
}
