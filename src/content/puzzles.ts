import { Chess } from 'chess.js'

/** Registro cru em public/data/puzzles.json (formato do Lichess). */
export interface RawPuzzle {
  id: string
  /** Posição ANTES do primeiro lance (que é do adversário). */
  fen: string
  /** Lances UCI separados por espaço; moves[0] é do adversário. */
  moves: string
  rating: number
  /** Temas separados por espaço. */
  themes: string
}

/**
 * Puzzle pronto para jogar. No CSV do Lichess o primeiro lance é do adversário:
 * aqui ele já foi aplicado. `fen` é a posição que o jogador vê, `opponentMove` é o
 * lance a animar antes, e `moves` é a solução: moves[0] (jogador), moves[1] (resposta), ...
 */
export interface Puzzle {
  id: string
  /** Posição inicial do puzzle (já com o lance do adversário aplicado). */
  fen: string
  /** Posição antes do lance do adversário (para animar a chegada). */
  preFen: string
  /** Último lance do adversário (UCI), já aplicado em `fen`. */
  opponentMove: string
  /** Solução em UCI, alternando jogador / adversário, começando pelo jogador. */
  moves: string[]
  rating: number
  themes: string[]
  /** Cor de quem resolve. */
  color: 'white' | 'black'
}

export interface PuzzleFile {
  puzzles: RawPuzzle[]
}

export type Fetcher = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>

export const PUZZLES_URL = 'data/puzzles.json'

export const THEME_NAMES: Record<string, string> = {
  fork: 'Garfo',
  pin: 'Cravada',
  hangingPiece: 'Peça desprotegida',
  mateIn1: 'Mate em 1',
  mateIn2: 'Mate em 2',
  mateIn3: 'Mate em 3',
  skewer: 'Espeto',
  discoveredAttack: 'Ataque descoberto',
  endgame: 'Final',
  opening: 'Abertura',
  middlegame: 'Meio-jogo',
  backRankMate: 'Mate na última fila',
  sacrifice: 'Sacrifício',
  trappedPiece: 'Peça encurralada',
}

export function themeName(theme: string): string {
  return THEME_NAMES[theme] ?? theme
}

function applyUci(game: Chess, uci: string): boolean {
  try {
    game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
    return true
  } catch {
    return false
  }
}

/** Converte o registro cru (primeiro lance = adversário) em um puzzle jogável. */
export function normalizePuzzle(raw: RawPuzzle): Puzzle | null {
  const all = raw.moves.split(' ').filter(Boolean)
  if (all.length < 2) return null
  const game = new Chess(raw.fen)
  if (!applyUci(game, all[0])) return null
  return {
    id: raw.id,
    preFen: raw.fen,
    fen: game.fen(),
    opponentMove: all[0],
    moves: all.slice(1),
    rating: raw.rating,
    themes: raw.themes.split(' ').filter(Boolean),
    color: game.turn() === 'w' ? 'white' : 'black',
  }
}

let cache: Puzzle[] | null = null
let inflight: { url: string; promise: Promise<Puzzle[]> } | null = null

/**
 * Versão preguiçosa de `normalizePuzzle`: não roda o chess.js ao carregar.
 * Aplicar o 1º lance de ~3.000 puzzles custava ~0,5 s de CPU ao abrir Treinar (4 s num Android
 * fraco, medido em npm run perf:anim). A cor sai da FEN crua (quem resolve é quem NÃO faz o
 * 1º lance) e `fen` só é calculada quando alguém lê (e fica guardada). Os puzzles do arquivo já
 * são validados no build e na atualização (update.ts usa a versão completa).
 */
export function normalizePuzzleLazy(raw: RawPuzzle): Puzzle | null {
  const all = raw.moves.split(' ').filter(Boolean)
  if (all.length < 2) return null
  const turno = raw.fen.split(' ')[1]
  if (turno !== 'w' && turno !== 'b') return null
  let fen: string | undefined
  return {
    id: raw.id,
    preFen: raw.fen,
    get fen() {
      if (fen === undefined) {
        const game = new Chess(raw.fen)
        fen = applyUci(game, all[0]) ? game.fen() : raw.fen
      }
      return fen
    },
    opponentMove: all[0],
    moves: all.slice(1),
    rating: raw.rating,
    themes: raw.themes.split(' ').filter(Boolean),
    color: turno === 'w' ? 'black' : 'white',
  }
}

/**
 * Carrega e normaliza os puzzles. A promise é cacheada por url (chamadas concorrentes dividem
 * o mesmo fetch; mudar a url invalida; falha não fica em cache). `fetcher` padrão: fetch relativo à base do app.
 */
export function loadPuzzles(fetcher?: Fetcher, url = PUZZLES_URL): Promise<Puzzle[]> {
  if (inflight && inflight.url === url) return inflight.promise
  const f: Fetcher = fetcher ?? ((u) => fetch(u))
  const entry: { url: string; promise: Promise<Puzzle[]> } = { url, promise: null as unknown as Promise<Puzzle[]> }
  entry.promise = (async () => {
    const res = await f(url)
    if (!res.ok) throw new Error('Não foi possível carregar os puzzles')
    const data = (await res.json()) as PuzzleFile
    const out: Puzzle[] = []
    for (const raw of data.puzzles) {
      const p = normalizePuzzleLazy(raw)
      if (p) out.push(p)
    }
    if (inflight === entry) cache = out
    return out
  })()
  inflight = entry
  entry.promise.catch(() => {
    if (inflight === entry) inflight = null
  })
  return entry.promise
}

export function clearPuzzleCache(): void {
  cache = null
  inflight = null
}

export interface PickOptions {
  rating: number
  theme?: string
  excludeIds?: Iterable<string>
  /** Fonte de aleatoriedade (testes). */
  rng?: () => number
}

/** Escolhe um puzzle perto do rating (janela cresce até achar); `null` se não houver. */
export function pickPuzzle(opts: PickOptions, pool: Puzzle[] | null = cache): Puzzle | null {
  if (!pool?.length) return null
  const excluded = new Set(opts.excludeIds ?? [])
  const rng = opts.rng ?? Math.random
  const base = pool.filter((p) => !excluded.has(p.id) && (!opts.theme || p.themes.includes(opts.theme)))
  if (!base.length) return null
  for (const win of [100, 200, 350, 600, Infinity]) {
    const near = base.filter((p) => Math.abs(p.rating - opts.rating) <= win)
    if (near.length) return near[Math.floor(rng() * near.length)]
  }
  return null
}

export interface MoveCheck {
  /** O lance resolve o passo (esperado ou mate alternativo no último lance). */
  correct: boolean
  /** Puzzle concluído com este lance. */
  finished: boolean
  /** Resposta do adversário (UCI) a animar, se houver. */
  reply?: string
}

/**
 * Confere o lance do jogador no passo `step` (índice em `puzzle.moves`, sempre par).
 * No último lance da solução, qualquer lance que dê xeque-mate também vale.
 */
export function checkMove(puzzle: Puzzle, step: number, uci: string): MoveCheck {
  const expected = puzzle.moves[step]
  if (expected === undefined) return { correct: false, finished: false }
  const isLast = step >= puzzle.moves.length - 1
  if (uci === expected) {
    return isLast
      ? { correct: true, finished: true }
      : { correct: true, finished: false, reply: puzzle.moves[step + 1] }
  }
  if (isLast) {
    const game = new Chess(puzzle.fen)
    for (let i = 0; i < step; i++) applyUci(game, puzzle.moves[i])
    if (applyUci(game, uci) && game.isCheckmate()) return { correct: true, finished: true }
  }
  return { correct: false, finished: false }
}
