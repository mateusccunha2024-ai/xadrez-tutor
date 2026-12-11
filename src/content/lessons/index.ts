import { moduleAberturas } from './m5-aberturas'
import { moduleFinais } from './m6-finais'
import { moduleMates } from './m3-mates'
import { modulePecas } from './m1-pecas'
import { moduleTaticas } from './m4-taticas'
import { moduleXeque } from './m2-xeque'
import { moduleMatesClassicos } from './m7-mates-classicos'
import { moduleTaticasAvancadas } from './m8-taticas-avancadas'
import { moduleFinaisTorre } from './m9-finais-torre'
import { moduleMaisAberturas } from './m10-mais-aberturas'
import { moduleReiPeao } from './m11-rei-peao'
import { moduleEstruturas } from './m12-estruturas'
import { moduleCalculo } from './m13-calculo'
import { modulePlanos } from './m14-planos'
import type { Exercise, Lesson, LessonModule } from './types'

export type { Exercise, Lesson, LessonModule } from './types'

/** Trilha ordenada: do básico (peças, xeque, mates) ao avançado (táticas, aberturas, finais de torre). */
export const TRAIL: LessonModule[] = [
  modulePecas,
  moduleXeque,
  moduleMates,
  moduleTaticas,
  moduleAberturas,
  moduleFinais,
  moduleMatesClassicos,
  moduleTaticasAvancadas,
  moduleMaisAberturas,
  moduleFinaisTorre,
  moduleReiPeao,
  moduleEstruturas,
  moduleCalculo,
  modulePlanos,
]

/** Todas as lições, na ordem da trilha. */
export const LESSONS: Lesson[] = TRAIL.flatMap((m) => m.lessons)

export function getLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id)
}

export function getModuleOf(lessonId: string): LessonModule | undefined {
  return TRAIL.find((m) => m.lessons.some((l) => l.id === lessonId))
}

/** Próxima lição da trilha (ou undefined se for a última). */
export function nextLesson(lessonId: string): Lesson | undefined {
  const i = LESSONS.findIndex((l) => l.id === lessonId)
  return i >= 0 ? LESSONS[i + 1] : undefined
}

/** Confere um lance (UCI) contra o exercício. */
export function checkExercise(exercise: Exercise, uci: string): boolean {
  return exercise.expected.includes(uci)
}
