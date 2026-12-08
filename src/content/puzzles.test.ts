/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  type Puzzle,
  type PuzzleFile,
  checkMove,
  clearPuzzleCache,
  loadPuzzles,
  pickPuzzle,
  themeName,
} from './puzzles'

const raw = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as PuzzleFile

describe('puzzles.json', () => {
  it('tem a quantidade e os campos esperados', () => {
    expect(raw.puzzles.length).toBeGreaterThan(2000)
    expect(raw.puzzles.length).toBeLessThanOrEqual(3100)
    const ids = new Set<string>()
    for (const p of raw.puzzles) {
      expect(p.id).toMatch(/^\w+$/)
      expect(typeof p.fen).toBe('string')
      expect(p.moves.split(' ').length).toBeGreaterThanOrEqual(2)
      expect(p.rating).toBeGreaterThanOrEqual(600)
      expect(p.rating).toBeLessThan(2000)
      expect(typeof p.themes).toBe('string')
      ids.add(p.id)
    }
    expect(ids.size).toBe(raw.puzzles.length)
  })

  it('FEN legal e todos os lances (incluindo o primeiro, do adversário) legais', () => {
    for (const p of raw.puzzles) {
      const g = new Chess(p.fen)
      for (const m of p.moves.split(' ')) {
        g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m.slice(4) || undefined })
      }
    }
  })
})

describe('loadPuzzles / pickPuzzle / checkMove', () => {
  let pool: Puzzle[]
  beforeAll(async () => {
    clearPuzzleCache()
    let calls = 0
    pool = await loadPuzzles(async () => {
      calls++
      return { ok: true, json: async () => raw }
    })
    await loadPuzzles(async () => {
      calls++
      return { ok: true, json: async () => raw }
    })
    expect(calls).toBe(1) // cache
  })

  it('normaliza: o lance do adversário já vem aplicado', () => {
    const p = pool[0]
    const r = raw.puzzles[0]
    expect(p.preFen).toBe(r.fen)
    expect(p.opponentMove).toBe(r.moves.split(' ')[0])
    expect(p.moves).toEqual(r.moves.split(' ').slice(1))
    expect(new Chess(p.fen).turn()).toBe(p.color === 'white' ? 'w' : 'b')
  })

  it('rejeita resposta HTTP com erro', async () => {
    clearPuzzleCache()
    await expect(loadPuzzles(async () => ({ ok: false, json: async () => ({}) }))).rejects.toThrow()
    await loadPuzzles(async () => ({ ok: true, json: async () => raw }))
  })

  it('chamadas concorrentes dividem o mesmo fetch e mudar a url invalida o cache', async () => {
    clearPuzzleCache()
    let calls = 0
    const f = async () => {
      calls++
      return { ok: true, json: async () => ({ puzzles: raw.puzzles.slice(0, 5) }) }
    }
    const [a, b] = await Promise.all([loadPuzzles(f, 'u1'), loadPuzzles(f, 'u1')])
    expect(calls).toBe(1)
    expect(a).toBe(b)
    await loadPuzzles(f, 'u1')
    expect(calls).toBe(1)
    await loadPuzzles(f, 'u2')
    expect(calls).toBe(2)
    // falha não fica em cache
    clearPuzzleCache()
    await expect(loadPuzzles(async () => ({ ok: false, json: async () => ({}) }), 'u3')).rejects.toThrow()
    await loadPuzzles(f, 'u3')
    expect(calls).toBe(3)
    clearPuzzleCache()
    await loadPuzzles(async () => ({ ok: true, json: async () => raw }))
  })

  it('pickPuzzle respeita rating, tema e excludeIds', () => {
    const rng = () => 0
    const a = pickPuzzle({ rating: 1000, theme: 'fork', rng }, pool)!
    expect(a.themes).toContain('fork')
    expect(Math.abs(a.rating - 1000)).toBeLessThanOrEqual(100)
    const b = pickPuzzle({ rating: 1000, theme: 'fork', excludeIds: [a.id], rng }, pool)!
    expect(b.id).not.toBe(a.id)
    expect(pickPuzzle({ rating: 1000, theme: 'temaInexistente' }, pool)).toBeNull()
    expect(pickPuzzle({ rating: 1000, excludeIds: pool.map((p) => p.id) }, pool)).toBeNull()
    expect(pickPuzzle({ rating: 1000 })).not.toBeNull() // usa o cache
  })

  it('checkMove: lance esperado avança e devolve a resposta', () => {
    const p = pool.find((x) => x.moves.length >= 3)!
    const r = checkMove(p, 0, p.moves[0])
    expect(r).toEqual({ correct: true, finished: false, reply: p.moves[1] })
    expect(checkMove(p, 0, 'a1a1').correct).toBe(false)
    const last = p.moves.length - 1
    expect(checkMove(p, last, p.moves[last])).toEqual({ correct: true, finished: true })
    expect(checkMove(p, 99, 'e2e4').correct).toBe(false)
  })

  it('checkMove: aceita mate alternativo no último lance', () => {
    const p: Puzzle = {
      id: 'alt', fen: '6k1/5ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1', preFen: '', opponentMove: '',
      moves: ['a1a8'], rating: 800, themes: ['mateIn1'], color: 'white',
    }
    expect(checkMove(p, 0, 'a1a8')).toEqual({ correct: true, finished: true })
    expect(checkMove(p, 0, 'd1d8')).toEqual({ correct: true, finished: true }) // mate alternativo
    expect(checkMove(p, 0, 'a1a7').correct).toBe(false) // não é mate
  })

  it('nomes de temas em PT-BR', () => {
    expect(themeName('fork')).toBe('Garfo')
    expect(themeName('algoNovo')).toBe('algoNovo')
  })
})

describe('normalizePuzzleLazy', () => {
  it('dá o mesmo resultado que a versão completa em todos os puzzles do arquivo', async () => {
    const { readFileSync } = await import('node:fs');
    const { normalizePuzzle, normalizePuzzleLazy } = await import('./puzzles');
    const data = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as { puzzles: Parameters<typeof normalizePuzzle>[0][] };
    for (const raw of data.puzzles) {
      const a = normalizePuzzle(raw);
      const b = normalizePuzzleLazy(raw);
      expect(b && { ...b }).toEqual(a);
    }
  });
  it('recusa registro sem lances suficientes', async () => {
    const { normalizePuzzleLazy } = await import('./puzzles');
    expect(normalizePuzzleLazy({ id: 'x', fen: '8/8/8/8/8/8/8/K6k w - - 0 1', moves: 'a1a2', rating: 1000, themes: '' })).toBeNull();
  });
});
