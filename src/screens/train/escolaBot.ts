// Escola (H3): escolhe o lance do bot de treino do nível. Só fala com o motor; a lógica de estilo fica em src/bots.
import { descreverCandidatos, escolherLance, personalidadePorId } from '../../bots/personalities';
import type { BotTreino } from '../../bots/treino';
import { getEngine, getMaia } from '../../services';
import type { Avaliacao } from './escolaMetodoDados';
import { UCI_RE } from './logic';

/** Lance UCI do bot. `historico` = FENs em ordem (a última é a posição atual). Maia que falha cai para o Stockfish limitado. */
export async function lanceDoBotTreino(bot: BotTreino, historico: string[]): Promise<string | null> {
  const fen = historico[historico.length - 1];
  if (bot.motor === 'maia' && bot.maia) {
    try {
      const uci = (await (await getMaia(bot.maia)).pickMove(historico)).uci;
      if (UCI_RE.test(uci)) return uci;
    } catch { /* usa o Stockfish */ }
  }
  const engine = await getEngine();
  const pers = bot.motor === 'persona' && bot.persona ? personalidadePorId(bot.persona) : undefined;
  if (pers) {
    const r = await engine.analyze(fen, { depth: pers.depth, movetimeMs: pers.movetimeMs, skill: pers.skill, multiPv: pers.multiPv });
    const linhas = r.lines ?? (r.bestMove ? [{ uci: r.bestMove, scoreCp: r.scoreCp, mate: r.mate }] : []);
    return escolherLance(descreverCandidatos(fen, linhas), pers) ?? r.bestMove;
  }
  return (await engine.analyze(fen, { depth: bot.depth, movetimeMs: bot.movetimeMs, skill: bot.skill })).bestMove;
}

/** Avaliação rápida para a análise depois da partida (do ponto de vista de quem joga na posição). */
export async function avaliarRapido(fen: string): Promise<Avaliacao> {
  const r = await (await getEngine()).analyze(fen, { depth: 9, movetimeMs: 200 });
  return { cp: r.scoreCp, mate: r.mate, bestMove: r.bestMove };
}
