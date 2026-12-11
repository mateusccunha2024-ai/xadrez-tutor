import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LESSONS, TRAIL, nivelDoModulo, posicaoNoCaminho, checkExercise, getLesson, nextLesson } from './lessons'

function legalUci(game: Chess): string[] {
  return game.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
}

describe('trilha de lições', () => {
  it('tem 15 módulos e ao menos 26 lições', () => {
    expect(TRAIL).toHaveLength(15)
    expect(LESSONS.length).toBeGreaterThanOrEqual(26)
  })

  it('ids únicos', () => {
    const ids = [...LESSONS.map((l) => l.id), ...LESSONS.flatMap((l) => l.exercises.map((e) => e.id))]
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const lesson of LESSONS) {
    describe(lesson.id, () => {
      it('texto curto: 1 a 3 parágrafos', () => {
        expect(lesson.paragraphs.length).toBeGreaterThanOrEqual(1)
        expect(lesson.paragraphs.length).toBeLessThanOrEqual(3)
        expect(lesson.title).not.toBe('')
      })
      it('tem ao menos 2 exercícios', () => {
        expect(lesson.exercises.length).toBeGreaterThanOrEqual(2)
      })
      for (const ex of lesson.exercises) {
        it(`${ex.id}: FEN legal e lances esperados legais`, () => {
          const game = new Chess(ex.fen) // lança se o FEN for inválido
          expect(game.isGameOver()).toBe(false)
          expect(ex.expected.length).toBeGreaterThan(0)
          const legal = legalUci(game)
          for (const m of ex.expected) expect(legal, `${ex.id}: ${m}`).toContain(m)
          expect(ex.hint).not.toBe('')
          expect(ex.success).not.toBe('')
          expect(ex.failure).not.toBe('')
          expect(ex.prompt).not.toBe('')
        })
      }
    })
  }

  it('níveis em ordem: Iniciante, depois Intermediário, depois Avançado', () => {
    const ordem = ['Iniciante', 'Intermediário', 'Avançado']
    const n = TRAIL.map((m) => ordem.indexOf(nivelDoModulo(m.id)))
    expect(n).toEqual([...n].sort((a, b) => a - b))
    expect(new Set(n).size).toBe(3)
  })

  it('posição no caminho', () => {
    expect(posicaoNoCaminho([])).toMatchObject({ nivel: 'Iniciante', proximo: 'Intermediário' })
    const ini = TRAIL.filter((m) => nivelDoModulo(m.id) === 'Iniciante').flatMap((m) => m.lessons.map((l) => l.id))
    expect(posicaoNoCaminho(ini)).toMatchObject({ nivel: 'Intermediário', proximo: 'Avançado' })
    expect(posicaoNoCaminho(LESSONS.map((l) => l.id))).toBeNull()
    expect(posicaoNoCaminho(ini.slice(1))?.faltam).toBe(1)
  })

  it('helpers', () => {
    expect(getLesson('torre-bispo')?.id).toBe('torre-bispo')
    expect(nextLesson(LESSONS[0].id)?.id).toBe(LESSONS[1].id)
    expect(nextLesson(LESSONS[LESSONS.length - 1].id)).toBeUndefined()
    const ex = LESSONS[0].exercises[0]
    expect(checkExercise(ex, ex.expected[0])).toBe(true)
    expect(checkExercise(ex, 'h2h4')).toBe(false)
  })
})
