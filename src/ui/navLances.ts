// Rever os lances já feitos durante/depois da partida e girar peças no modo presencial (lógica pura).
import { Chess } from 'chess.js';

export type AcaoNav = 'inicio' | 'voltar' | 'avancar' | 'fim';

/** `ver` = índice da posição vista (0 = inicial) ou null = ao vivo. Chegar na última posição volta ao vivo. */
export function navegar(ver: number | null, total: number, acao: AcaoNav): number | null {
  const atual = ver ?? total;
  const alvo = acao === 'inicio' ? 0 : acao === 'fim' ? total : Math.max(0, Math.min(total, atual + (acao === 'voltar' ? -1 : 1)));
  return alvo >= total ? null : alvo;
}

export interface PosicaoVista { fen: string; lastMove?: [string, string]; check: boolean }

/** Posição depois dos `ply` primeiros lances. */
export function posicaoEm(ucis: readonly string[], ply: number): PosicaoVista {
  const c = new Chess();
  let lastMove: [string, string] | undefined;
  for (const u of ucis.slice(0, ply)) {
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    lastMove = [u.slice(0, 2), u.slice(2, 4)];
  }
  return { fen: c.fen(), lastMove, check: c.inCheck() };
}

/**
 * Presencial: as peças ficam de cabeça para baixo quando é a vez de quem está do outro lado da mesa
 * (o jogador do alto do tabuleiro). `manual` inverte o resultado.
 */
export function pecasGiradas(o: { auto: boolean; manual: boolean; vez: 'w' | 'b'; orientacao: 'white' | 'black' }): boolean {
  const embaixo = o.orientacao === 'white' ? 'w' : 'b';
  return (o.auto && o.vez !== embaixo) !== o.manual;
}

const CHAVE_GIRO = 'xt.giroPecas';
export function lerGiroAuto(kv: Pick<Storage, 'getItem'>): boolean { return kv.getItem(CHAVE_GIRO) !== '0'; }
export function salvarGiroAuto(kv: Pick<Storage, 'setItem'>, v: boolean): void { kv.setItem(CHAVE_GIRO, v ? '1' : '0'); }
