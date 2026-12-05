import { moduleAberturas } from './m5-aberturas'
import { moduleFinais } from './m6-finais'
import { moduleMates } from './m3-mates'
import { modulePecas } from './m1-pecas'
import { moduleTaticas } from './m4-taticas'
import { moduleXeque } from './m2-xeque'
import type { Exercise, Lesson, LessonModule } from './types'

export type { Exercise, Lesson, LessonModule } from './types'

/** Trilha ordenada: peças, xeque/mate, mates básicos, táticas, aberturas, finais. */
export const TRAIL: LessonModule[] = [
  modulePecas,
  moduleXeque,
  moduleMates,
  moduleTaticas,
  moduleAberturas,
  moduleFinais,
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
