// Partidas diárias por correspondência (F11): 1 lance do aluno por dia contra um bot, até 3 ao mesmo tempo.
import { Chess } from 'chess.js';
import { parseOpponent, PlayGame, type Opponent, type Side } from './state';

export const DIARIAS_KEY = 'xt.diarias';
export const MAX_DIARIAS = 3;

export interface Diaria {
  id: string;
  opp: Opponent;
  player: Side;
  /** Lances em UCI. */
  moves: string[];
  startedAt: number;
  /** Dia (AAAA-MM-DD, local) em que o aluno jogou pela última vez; '' se nunca. */
  lastDay: string;
}

export type StatusDiaria = 'sua-vez' | 'vez-do-bot' | 'amanha';

export function diaKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadDiarias(store: Store): Diaria[] {
  try {
    const raw = JSON.parse(store.getItem(DIARIAS_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    const out: Diaria[] = [];
    for (const r of raw as Partial<Diaria>[]) {
      if (typeof r?.id !== 'string' || !Array.isArray(r.moves) || (r.player !== 'w' && r.player !== 'b')) continue;
      out.push({
        id: r.id,
        opp: parseOpponent(JSON.stringify(r.opp)),
        player: r.player,
        moves: r.moves.filter((m): m is string => typeof m === 'string'),
        startedAt: Number(r.startedAt) || 0,
        lastDay: typeof r.lastDay === 'string' ? r.lastDay : '',
      });
    }
    return out.slice(0, MAX_DIARIAS);
  } catch { return []; }
}

export function saveDiarias(store: Store, list: readonly Diaria[]): void {
  try { store.setItem(DIARIAS_KEY, JSON.stringify(list.slice(0, MAX_DIARIAS))); } catch { /* sem espaço: ignora */ }
}

/** De quem é a vez na partida guardada. */
export function turnoDiaria(d: Diaria): Side {
  return d.moves.length % 2 === 0 ? 'w' : 'b';
}

export function statusDiaria(d: Diaria, hoje: string): StatusDiaria {
  if (turnoDiaria(d) !== d.player) return 'vez-do-bot';
  return d.lastDay === hoje && d.moves.length > (d.player === 'w' ? 0 : 1) ? 'amanha' : 'sua-vez';
}

export const STATUS_TEXTO: Record<StatusDiaria, string> = {
  'sua-vez': 'Sua vez',
  'vez-do-bot': 'Vez do bot',
  amanha: 'Próximo lance amanhã',
};

export function novaDiaria(opp: Opponent, player: Side, now = Date.now()): Diaria {
  return { id: `d${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, opp, player, moves: [], startedAt: now, lastDay: '' };
}

/** Reconstrói a partida (sem dica/desfazer) a partir dos lances guardados. */
export function diariaParaJogo(d: Diaria): PlayGame {
  const g = new PlayGame(d.player, d.opp, d.startedAt);
  g.daily = d.id;
  g.replay(d.moves);
  return g;
}

/** Atualiza a partida guardada com o estado atual do jogo (e o dia, se o aluno acabou de jogar). */
export function atualizarDiaria(list: readonly Diaria[], g: PlayGame, hoje: string | null): Diaria[] {
  return list.map((d) => {
    if (d.id !== g.daily) return d;
    const moves = g.uciMoves();
    return { ...d, moves, lastDay: hoje ?? d.lastDay };
  });
}

export function removerDiaria(list: readonly Diaria[], id: string): Diaria[] {
  return list.filter((d) => d.id !== id);
}

/** O aluno já usou o lance de hoje nesta partida? */
export function travadaHoje(d: Diaria, hoje: string): boolean {
  return statusDiaria(d, hoje) === 'amanha';
}

export function posicaoValida(d: Diaria): boolean {
  const c = new Chess();
  try { for (const u of d.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return true; } catch { return false; }
}
