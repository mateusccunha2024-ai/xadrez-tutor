export {
  OTIMO_MAX_LOSS,
  BOM_MAX_LOSS,
  IMPRECISAO_MAX_LOSS,
  ERRO_MAX_LOSS,
  MATE_CP,
  classifyMove,
  scoreToCp,
  cpLossFromScores,
} from './classify';
export type { Classificacao, ClassifyOpts } from './classify';
export { hangingPieces, forks, pins, mateThreat, materialBalance, PIECE_VALUE } from './tactics';
export type { TacticalFact } from './tactics';
export { analyzeGame, winPercent, accuracyFromWinPercent, aggregateAccuracy } from './review';
export type { AnalyzerLike, ReviewOptions, MoveReview, ReviewSummary, GameReview } from './review';
export {
  moveFacts, motivosDoLance, explainBest, explainRefutation, descreverAcao,
  compararComMelhor, avalTexto, aval, nomeGanho, peca, pecaCor,
} from './explain';
export type { MoveFacts, Aval } from './explain';
