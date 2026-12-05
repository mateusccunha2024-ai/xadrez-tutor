/** Contrato público do professor offline ("cérebro" sem internet). */
export { COACH_NAME, FRASES, frase, pick, descPeca, PECAS, corNome, sanPt } from './persona';
export type { Situacao, Dono } from './persona';
export { explainFact, explainReview, explainPosition } from './explain';
export type { FactCtx } from './explain';
export { CoachDialog } from './socratic';
export type { Etapa } from './socratic';
export { planLesson, buildTodayPlan, botNivelPara, META_MINUTOS } from './planner';
export type { PlanInput, PlanItem, TodayPlan, LessonRef, PuzzleRef } from './planner';
export { OfflineCoach, withFallback, validateMessage } from './provider';
export type { CoachProvider, FallbackOptions } from './provider';
export type { CoachMessage, CoachContext, Seta, CorSeta, Opcao } from './types';
