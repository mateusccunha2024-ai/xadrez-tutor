/** Contrato público do professor offline ("cérebro" sem internet). */
export { COACH_NAME, FRASES, ROTEIRO, REGRAS, PORQUES, CHECAGENS, frase, pick, descPeca, PECAS, corNome, sanPt, sanTela } from './persona';
export type { Situacao, Dono, Tema } from './persona';
export { explainFact, explainReview, explainPosition, temaDoReview, fechoDidatico } from './explain';
export type { FactCtx } from './explain';
export { CoachDialog } from './socratic';
export type { Etapa } from './socratic';
export { planLesson, buildTodayPlan, botNivelPara, META_MINUTOS } from './planner';
export type { PlanInput, PlanItem, TodayPlan, LessonRef, PuzzleRef } from './planner';
export { OfflineCoach, withFallback, validateMessage } from './provider';
export type { CoachProvider, FallbackOptions } from './provider';
export type { CoachMessage, CoachContext, TipoFala, Seta, CorSeta, Opcao } from './types';
