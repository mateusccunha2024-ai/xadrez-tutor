// Elo entre o oponente ESCOLHIDO na interface e o motor EXECUTADO. Pura (motores injetados).
// A tela mostra `resolverOponente(o)` e joga `lanceDoOponente(o, …)`: as duas partem do mesmo objeto,
// então nome, avatar, rating e parâmetros exibidos são exatamente os do motor que responde.
import { personalidadePorId, type Personalidade } from '../../bots/personalities';
import { lanceComForca, lanceDoBot, perfilDaPersonalidade, perfilDoNivel, type MotorBot, type PerfilBot } from '../../bots/forca';
import { ID_ESPELHO } from '../../bots/estilo';
import type { MaiaBot } from '../../bots/maia';
import { opponentKey, opponentName, opponentRating, type Opponent } from './state';

export type TipoMotor = 'maia' | 'stockfish';

export interface OponenteResolvido {
  /** Chave estável (desbloqueios/progresso). */
  chave: string | undefined;
  nome: string;
  rating: number;
  /** Quem de fato calcula o lance quando tudo funciona. */
  motor: TipoMotor | null;
  /** Perfil de força usado no Stockfish (nulo no Maia e entre amigos). */
  perfil: PerfilBot | null;
  personalidade: Personalidade | null;
  maia: 1100 | 1500 | 1900 | null;
  nivel: number | null;
}

/** Resolve o oponente. Persona desconhecida → `null` (nunca troca por outro bot em silêncio). */
export function resolverOponente(o: Opponent): OponenteResolvido | null {
  const base = { chave: opponentKey(o), nome: opponentName(o), rating: opponentRating(o) };
  switch (o.kind) {
    case 'amigo': return { ...base, motor: null, perfil: null, personalidade: null, maia: null, nivel: null };
    case 'maia': return { ...base, motor: 'maia', perfil: null, personalidade: null, maia: o.rating, nivel: null };
    case 'stockfish': return { ...base, motor: 'stockfish', perfil: perfilDoNivel(o.level, base.rating), personalidade: null, maia: null, nivel: o.level };
    case 'persona': {
      const p = personalidadePorId(o.id);
      if (!p) return null;
      return { ...base, motor: 'stockfish', perfil: perfilDaPersonalidade(p), personalidade: p, maia: null, nivel: null };
    }
  }
}

export interface DependenciasMotor {
  stockfish(): Promise<MotorBot>;
  maia(rating: 1100 | 1500 | 1900): Promise<Pick<MaiaBot, 'pickMove'>>;
  /** Livro de aberturas do Espelho (só a persona Espelho). */
  livroEspelho?(fen: string, plies: number, legais: string[]): string | null;
}

export interface Lance { uci: string | null; motor: TipoMotor; /** o Maia falhou e o Stockfish limitado respondeu no lugar */ reserva: boolean }

const legaisDe = async (fen: string): Promise<string[]> => {
  const { Chess } = await import('chess.js');
  return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
};

/**
 * Lance do oponente escolhido. Maia → rede Maia (o Stockfish só entra se ela falhar, e então `reserva: true`
 * para a interface avisar). Persona/Liga → o perfil dela. Nível Stockfish → o perfil do nível.
 */
export async function lanceDoOponente(o: Opponent, dep: DependenciasMotor, ctx: { fen: string; historico: string[]; plies: number }, rng: () => number = Math.random): Promise<Lance> {
  const r = resolverOponente(o);
  if (!r || !r.motor) throw new Error('Oponente sem motor');
  if (r.motor === 'maia' && r.maia) {
    try {
      const uci = (await (await dep.maia(r.maia)).pickMove(ctx.historico, { random: rng })).uci;
      return { uci, motor: 'maia', reserva: false };
    } catch {
      return { uci: await lanceComForca(await dep.stockfish(), ctx.fen, r.rating, undefined, rng), motor: 'stockfish', reserva: true };
    }
  }
  if (r.personalidade?.id === ID_ESPELHO && dep.livroEspelho) {
    const livro = dep.livroEspelho(ctx.fen, ctx.plies, await legaisDe(ctx.fen));
    if (livro) return { uci: livro, motor: 'stockfish', reserva: false };
  }
  return { uci: await lanceDoBot(await dep.stockfish(), ctx.fen, r.perfil as PerfilBot, rng), motor: 'stockfish', reserva: false };
}
