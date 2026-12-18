/** Problema do dia: cliente da API. O problema em si vem do módulo do servidor (o mesmo para todo mundo no dia). */
import { chamar } from './api';
import { diaBR } from '../../server/src/economia/catalogo';
import type { VisaoProblema } from '../../server/src/problema/problema';

export type { VisaoProblema, LinhaProblema } from '../../server/src/problema/problema';
export { problemaDoDia, textoTempo, lancesDoJogador, GOLD_PROBLEMA } from '../../server/src/problema/problema';

export interface RespTerminar { ms: number; novo: boolean; gold: number; saldo: number | null; visao: VisaoProblema }

export const problemaApi = {
  ver: (token: string) => chamar<VisaoProblema & { id: string }>('GET', '/online/ranking/problema', undefined, token),
  comecar: (token: string) => chamar<{ dia: string; i: number; ms: number | null }>('POST', '/online/ranking/problema/comecar', {}, token),
  terminar: (token: string, dia: string, lances: string[]) => chamar<RespTerminar>('POST', '/online/ranking/problema/terminar', { dia, lances }, token),
};

/** "1º lugar de 12", "Você é o único até agora". */
export function textoPosicao(pos: number, total: number): string {
  if (total <= 1) return 'Você é o primeiro a resolver hoje';
  return `${pos}º lugar de ${total}`;
}

/** Dia do problema (fuso de Brasília, igual ao servidor). */
export const diaDoProblema = (agora = Date.now()): string => diaBR(agora);
