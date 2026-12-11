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
import { moduleErrosAbertura } from './m15-erros-abertura'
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
  moduleErrosAbertura,
  moduleMatesClassicos,
  moduleTaticasAvancadas,
  moduleMaisAberturas,
  moduleFinaisTorre,
  moduleReiPeao,
  moduleEstruturas,
  moduleCalculo,
  modulePlanos,
]

export type Nivel = 'Iniciante' | 'Intermediário' | 'Avançado'
const NIVEIS: Record<string, Nivel> = {
  'mates-classicos': 'Intermediário', 'taticas-avancadas': 'Intermediário', 'mais-aberturas': 'Intermediário', 'finais-torre': 'Intermediário',
  'rei-peao-2': 'Avançado', estruturas: 'Avançado', calculo: 'Avançado', planos: 'Avançado',
}
/** Nível do módulo no caminho do iniciante ao avançado (padrão: Iniciante). */
export function nivelDoModulo(id: string): Nivel {
  return NIVEIS[id] ?? 'Iniciante'
}

/** Onde o aluno está no caminho: nível da próxima lição e quantas faltam para fechar esse nível. */
export function posicaoNoCaminho(feitas: readonly string[]): { nivel: Nivel; faltam: number; proximo: Nivel | null } | null {
  const i = TRAIL.findIndex((m) => m.lessons.some((l) => !feitas.includes(l.id)))
  if (i < 0) return null
  const nivel = nivelDoModulo(TRAIL[i].id)
  const faltam = TRAIL.filter((m) => nivelDoModulo(m.id) === nivel).flatMap((m) => m.lessons).filter((l) => !feitas.includes(l.id)).length
  const depois = TRAIL.slice(i).map((m) => nivelDoModulo(m.id)).find((n) => n !== nivel) ?? null
  return { nivel, faltam, proximo: depois }
}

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
