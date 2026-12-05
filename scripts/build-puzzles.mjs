// Gera public/data/puzzles.json a partir do início do CSV de puzzles do Lichess (CC0).
// Uso: node scripts/build-puzzles.mjs
// Baixa por streaming só o começo do .zst (para após ~60 mil linhas), usando o zstd embutido
// no Node >= 22.15 (zlib.createZstdDecompress). Nenhuma dependência extra.
//
// ATENÇÃO (formato do Lichess): em `Moves`, o PRIMEIRO lance é do ADVERSÁRIO e o `FEN` é a
// posição ANTES dele. O puzzle de verdade começa depois desse lance; o jogador resolve com
// moves[1], moves[3], ... e o adversário responde moves[2], moves[4], ... O JSON guarda os
// dados crus; `src/content/puzzles.ts` (loadPuzzles) faz essa normalização.
import { createZstdDecompress } from 'node:zlib'
import { Readable } from 'node:stream'
import { writeFileSync, mkdirSync } from 'node:fs'
import { Chess } from 'chess.js'

const SRC = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const MAX_LINES = 60000
const TARGET = 3000
const BANDS = [600, 800, 1000, 1200, 1400, 1600, 1800] // faixas [b, b+200)
const THEMES = ['fork', 'pin', 'hangingPiece', 'mateIn1', 'mateIn2', 'skewer', 'discoveredAttack',
  'endgame', 'opening', 'middlegame', 'backRankMate', 'sacrifice', 'trappedPiece', 'mateIn3']
const OUT = new URL('../public/data/puzzles.json', import.meta.url)

const ac = new AbortController()
const res = await fetch(SRC, { signal: ac.signal })
if (!res.ok || !res.body) throw new Error('download falhou: ' + res.status)
const dec = createZstdDecompress()
// O arquivo começa com um frame "skippable" (magic 0x184D2A5x) que o zstd do Node não pula; removemos à mão.
async function* body() {
  let first = true
  for await (const c of Readable.fromWeb(res.body)) {
    if (first) {
      first = false
      if ((c.readUInt32LE(0) & 0xfffffff0) >>> 0 === 0x184d2a50) { yield c.subarray(8 + c.readUInt32LE(4)); continue }
    }
    yield c
  }
}
Readable.from(body()).pipe(dec)
dec.on('error', e => { if (!ac.signal.aborted) console.error('zstd:', e.message) })

const rows = []
let buf = ''
let lines = 0
outer: for await (const chunk of dec) {
  buf += chunk.toString('utf8')
  let i
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i)
    buf = buf.slice(i + 1)
    if (lines++ === 0) continue // cabeçalho
    const c = line.split(',')
    // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,...
    if (c.length < 8) continue
    const rating = +c[3]
    if (+c[5] < 80 || +c[6] < 500 || rating < 600 || rating >= 2000) continue
    rows.push({ id: c[0], fen: c[1], moves: c[2], rating, themes: c[7].split(' ') })
    if (lines >= MAX_LINES) break outer
  }
}
ac.abort()
console.log(`linhas lidas: ${lines}, candidatos: ${rows.length}`)

// Validação leve: primeiro lance e solução precisam ser legais.
function valid(p) {
  try {
    const g = new Chess(p.fen)
    for (const m of p.moves.split(' ')) {
      g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    }
    return true
  } catch { return false }
}

// Distribuição: por faixa, round-robin entre temas-alvo; sobra preenchida com qualquer puzzle.
const perBand = Math.floor(TARGET / BANDS.length)
const chosen = []
for (const b of BANDS) {
  const pool = rows.filter(r => r.rating >= b && r.rating < b + 200)
  const used = new Set()
  const picked = []
  const byTheme = THEMES.map(t => pool.filter(r => r.themes.includes(t)))
  let progress = true
  while (picked.length < perBand && progress) {
    progress = false
    for (const list of byTheme) {
      while (list.length) {
        const r = list.shift()
        if (used.has(r.id) || !valid(r)) continue
        used.add(r.id); picked.push(r); progress = true
        break
      }
      if (picked.length >= perBand) break
    }
  }
  for (const r of pool) {
    if (picked.length >= perBand) break
    if (!used.has(r.id) && valid(r)) { used.add(r.id); picked.push(r) }
  }
  console.log(`faixa ${b}: ${picked.length}/${pool.length}`)
  chosen.push(...picked)
}

const out = chosen.map(r => ({
  id: r.id, fen: r.fen, moves: r.moves, rating: r.rating,
  themes: r.themes.filter(t => THEMES.includes(t) || /^mateIn\d$/.test(t)).join(' '),
}))
mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true })
writeFileSync(OUT, JSON.stringify({ source: 'lichess.org puzzle database (CC0)', note: 'moves[0] é o lance do adversário; fen é a posição antes dele', puzzles: out }))
console.log('puzzles:', out.length)
