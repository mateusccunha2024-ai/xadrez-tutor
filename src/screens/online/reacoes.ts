// Reações rápidas na partida online: botões com emoji que fazem a reação subir por cima do tabuleiro,
// dos dois lados. O servidor repassa só ids da lista REACOES e descarta a que chega antes de 1,5 s.
import { REACAO_INTERVALO_MS, REACOES } from '../../online/protocol';

export { REACOES, REACAO_INTERVALO_MS };

export interface BolhaReacao { n: number; id: string; emoji: string; texto: string; meu: boolean; x: number }

/** Reação conhecida pelo id (as outras são ignoradas). */
export const reacaoPorId = (id: string) => REACOES.find((r) => r.id === id);

/** Pode mandar outra reação agora (mesmo intervalo do servidor). */
export const podeReagir = (ultima: number, agora: number) => agora - ultima >= REACAO_INTERVALO_MS;

/** No máximo 4 bolhas na tela; a mais antiga sai primeiro. */
export const MAX_BOLHAS = 4;

/** Acrescenta uma bolha, com uma posição horizontal levemente diferente a cada vez (de 20% a 80%). */
export function novaBolha(lista: readonly BolhaReacao[], id: string, meu: boolean, n: number): BolhaReacao[] {
  const r = reacaoPorId(id);
  if (!r) return [...lista];
  const x = 20 + ((n * 23) % 61);
  return [...lista, { n, id, emoji: r.emoji, texto: r.texto, meu, x }].slice(-MAX_BOLHAS);
}
