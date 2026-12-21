// Finds tactics puzzles with the engine and checks them, so every puzzle in src/puzzles/data.js
// has a solution that is verified rather than trusted.
//
//   node scripts/mine-puzzles.js --games 30 --seed 1 --out /tmp/mined.json     (mine from self-play)
//   node scripts/mine-puzzles.js --fens candidates.txt --out /tmp/checked.json  (check your own FENs)
//
// A position becomes a puzzle when the side to move has one clearly best move (or one forced
// mate) at every step of the solution, and the first move is not obvious to a very shallow search.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Game } from '../src/engine/game.js'
import { Position } from '../src/engine/position.js'
import { Searcher, MATE } from '../src/engine/search.js'
import { evaluate } from '../src/engine/evaluate.js'
import { moveToUci } from '../src/engine/san.js'
import { BOOK_LINES } from '../src/engine/book.js'

import { material, seededRandom } from './levels-match.js'

const INF = 32000
const isMate = s => s > MATE - 200

// Every legal move with its score (for the side to move), best first, searched to `depth`.
export function scoreRootMoves(searcher, pos, depth) {
  searcher.deadline = Infinity
  const out = []
  for (const m of pos.legalMoves()) {
    pos.makeMove(m)
    const s = -searcher.search(pos, depth - 1, -INF, INF, 1, true)
    pos.undoMove()
    out.push({ m, uci: moveToUci(m), score: s })
  }
  return out.sort((a, b) => b.score - a.score)
}

const isCheckmate = pos => pos.inCheck() && pos.legalMoves().length === 0

// Turns a position into a puzzle, or returns null with the reason it was rejected.
// `allowTrivial` keeps positions where a depth 2 search already finds the answer (mate in one).
export function buildPuzzle(fen, { allowTrivial = false } = {}) {
  let pos
  try { pos = new Position(fen) } catch { return { reason: 'bad fen' } }
  const searcher = new Searcher()
  // cheap screen: one ordinary search tells us whether anything big is on at all
  const quick = searcher.think(pos, { maxDepth: 4, timeMs: 150 })
  if (!quick.move) return { reason: 'no moves' }
  if (quick.score < 150 && !isMate(quick.score)) return { reason: 'no big gain' }
  const roots = scoreRootMoves(searcher, pos, 5)
  if (roots.length < 2) return { reason: 'too few moves' }
  const [best, second] = roots

  if (isMate(best.score)) {
    const plies = MATE - best.score // plies until mate, counting our move as 1
    if (plies > 5) return { reason: 'mate too deep' }
    if (isMate(second.score)) return { reason: 'several mates' }
    const solution = []
    let depth = plies
    let cur = best
    for (;;) {
      solution.push(cur.uci)
      pos.makeMove(cur.m)
      if (isCheckmate(pos)) break
      const replies = scoreRootMoves(searcher, pos, depth - 1)
      if (!replies.length) return { reason: 'odd line' }
      solution.push(replies[0].uci)
      pos.makeMove(replies[0].m)
      depth -= 2
      const mine = scoreRootMoves(searcher, pos, depth)
      if (!isMate(mine[0].score) || (mine[1] && isMate(mine[1].score))) return { reason: 'mate not unique' }
      cur = mine[0]
    }
    const first = new Position(fen)
    const shallow = scoreRootMoves(searcher, first, 2)[0]
    if (!allowTrivial && isMate(shallow.score)) return { reason: 'trivial mate' }
    const n = (solution.length + 1) / 2
    return { fen, solution, theme: 'mate', mateIn: n, level: n === 1 ? 1 : n === 2 ? 2 : 3 }
  }

  // winning material: the best move must be clearly better than every other move
  if (best.score < 200) return { reason: 'no big gain' }
  if (best.score - second.score < 120) return { reason: 'not unique' }
  if (evaluate(pos) > 150) return { reason: 'already winning' }
  let neededDepth = 0
  for (let d = 1; d <= 4 && !neededDepth; d++) {
    if (scoreRootMoves(searcher, pos, d)[0].uci === best.uci) neededDepth = d
  }
  if (!neededDepth) neededDepth = 5
  if (!allowTrivial && neededDepth <= 1) return { reason: 'too obvious' }
  return { fen, solution: [best.uci], theme: 'material', gain: best.score, level: neededDepth <= 2 ? 1 : neededDepth === 3 ? 2 : 3 }
}

const keyOf = fen => fen.split(' ').slice(0, 4).join(' ')

// Weak, noisy self-play creates the kind of mistakes that tactics grow from.
export function* selfPlayPositions(games, rng = Math.random) {
  for (let g = 0; g < games; g++) {
    const game = new Game()
    const line = BOOK_LINES[Math.floor(rng() * BOOK_LINES.length)].split(' ')
    const plies = 4 + Math.floor(rng() * 6)
    for (const san of line.slice(0, plies)) game.playSan(san)
    const searcher = new Searcher()
    while (!game.result && game.history.length < 90) {
      const pos = game.pos
      const ply = game.history.length
      // skip positions where the side to move is already clearly winning, or is in check
      if (ply >= 8 && !pos.inCheck() && Math.abs(material(pos)) <= 2) yield game.fen
      const r = searcher.think(pos, { maxDepth: 2, timeMs: 30, noise: 170, blunder: 0.12 })
      if (!r.move) break
      game.play(game.pos.findMove(r.move.from, r.move.to, r.move.promo))
    }
  }
}

function parseArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true }
  return a
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.seed) Math.random = seededRandom(Number(args.seed))
  const out = args.out
  const found = out && existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : []
  const seen = new Set(found.map(p => keyOf(p.fen)))
  const limit = Number(args.limit || Infinity)
  const reasons = {}
  let tried = 0
  const source = args.fens
    ? readFileSync(args.fens, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    : selfPlayPositions(Number(args.games || 10), Math.random)
  const deadline = Date.now() + Number(args.seconds || 240) * 1000
  for (const fen of source) {
    if (Date.now() > deadline || found.length >= limit) break
    if (seen.has(keyOf(fen))) continue
    seen.add(keyOf(fen))
    tried++
    const p = buildPuzzle(fen, { allowTrivial: !!args.fens })
    if (p.solution) found.push(p)
    else reasons[p.reason] = (reasons[p.reason] || 0) + 1
  }
  if (out) writeFileSync(out, JSON.stringify(found, null, 2) + '\n')
  console.log(`tried ${tried} positions, kept ${found.length}`, reasons)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
