/** Exercício de uma lição: o aluno joga UM lance na posição dada. */
export interface Exercise {
  id: string
  /** Enunciado curto. */
  prompt: string
  /** Posição inicial (FEN legal); o aluno joga pelo lado que tem a vez. */
  fen: string
  /** Lances aceitos como acerto, em UCI (ex.: "e2e4", "a7a8q"). */
  expected: string[]
  hint: string
  success: string
  failure: string
}

export interface Lesson {
  id: string
  title: string
  /** No máximo 3 parágrafos curtos. */
  paragraphs: string[]
  /** Pelo menos 2. */
  exercises: Exercise[]
}

export interface LessonModule {
  id: string
  title: string
  lessons: Lesson[]
}
