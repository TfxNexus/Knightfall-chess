// Finds tactics puzzles with the engine and checks them, so every puzzle in src/puzzles/data.js
// has a solution that is verified rather than trusted.
//
//   node scripts/mine-puzzles.js --games 30 --seed 1 --out /tmp/mined.json     (mine from self-play)
//   node scripts/mine-puzzles.js --mates --games 200 --seed 1 --out /tmp/mates.json (mate in 2 and 3 only)
//   node scripts/mine-puzzles.js --lines --games 200 --seed 1 --out /tmp/lines.json (two-move material only)
//   node scripts/mine-puzzles.js --fens candidates.txt --out /tmp/checked.json  (check your own FENs)
//
// A position becomes a puzzle when the side to move has one clearly best move (or one forced
// mate) at every step of the solution, and the first move is not obvious to a very shallow search.
// With --mates, mates in 2 and 3 are proven by trying every move and every reply instead.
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

// The shallowest depth (1 to 4, else 5) at which a search finds `uci`. Each depth gets its own
// searcher: a transposition table left by a deeper search would hand the answer to a shallow one.
export function neededDepth(pos, uci) {
  for (let d = 1; d <= 4; d++) if (scoreRootMoves(new Searcher(), pos, d)[0].uci === uci) return d
  return 5
}

export const materialLevel = depth => (depth <= 2 ? 1 : depth === 3 ? 2 : 3)

// Turns a position into a puzzle, or returns null with the reason it was rejected.
// `allowTrivial` keeps positions where a depth 2 search already finds the answer (mate in one).
// `screenMs` caps the first screening search; tests pass Infinity so a slow machine cannot change
// the verdict.
export function buildPuzzle(fen, { allowTrivial = false, screenMs = 150 } = {}) {
  let pos
  try { pos = new Position(fen) } catch { return { reason: 'bad fen' } }
  const searcher = new Searcher()
  // cheap screen: one ordinary search tells us whether anything big is on at all
  const quick = searcher.think(pos, { maxDepth: 4, timeMs: screenMs })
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
    const shallow = scoreRootMoves(new Searcher(), first, 2)[0]
    if (!allowTrivial && isMate(shallow.score)) return { reason: 'trivial mate' }
    const n = (solution.length + 1) / 2
    return { fen, solution, theme: 'mate', mateIn: n, level: n === 1 ? 1 : n === 2 ? 2 : 3 }
  }

  // winning material: the best move must be clearly better than every other move
  if (best.score < 200) return { reason: 'no big gain' }
  if (best.score - second.score < 120) return { reason: 'not unique' }
  if (evaluate(pos) > 150) return { reason: 'already winning' }
  const depth = neededDepth(pos, best.uci)
  if (!allowTrivial && depth <= 1) return { reason: 'too obvious' }
  return { fen, solution: [best.uci], theme: 'material', gain: best.score, level: materialLevel(depth) }
}

// ---- two-move material tactics ----

// The one move that is at least `margin` better than every other, or null.
function clearBest(pos, depth, margin = 120) {
  const [best, second] = scoreRootMoves(new Searcher(), pos, depth)
  return second && !isMate(best.score) && best.score - second.score >= margin ? best : null
}

// move, reply, move: both of the player's moves are clearly best, and the material only arrives
// with the second one. `level` is 2, or 3 when the first move needs a depth of 4 or more.
export function buildLinePuzzle(fen) {
  let pos
  try { pos = new Position(fen) } catch { return { reason: 'bad fen' } }
  const quick = new Searcher().think(pos, { maxDepth: 4, timeMs: Infinity })
  if (!quick.move || quick.score < 150 || isMate(quick.score)) return { reason: 'no big gain' }
  if (evaluate(pos) > 150) return { reason: 'already winning' }
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1
  const start = material(pos) * sign
  const gained = () => material(pos) * sign - start

  const first = clearBest(pos, 5)
  if (!first || first.score < 200) return { reason: 'first move not unique' }
  pos.makeMove(first.m)
  if (gained() >= 2) return { reason: 'won at once' }
  const [reply] = scoreRootMoves(new Searcher(), pos, 5)
  if (!reply) return { reason: 'game over' }
  pos.makeMove(reply.m)
  const second = clearBest(pos, 5)
  if (!second) return { reason: 'second move not unique' }
  if (second.m.captured && reply.m.captured && second.m.to === reply.m.to) return { reason: 'plain recapture' }
  pos.makeMove(second.m)
  if (isCheckmate(pos)) return { reason: 'mate' }
  // the gain has to survive the best answer and our best move after it
  for (let i = 0; i < 2; i++) {
    const [next] = scoreRootMoves(new Searcher(), pos, 4)
    if (!next) return { reason: 'game over' }
    pos.makeMove(next.m)
  }
  if (gained() < 2) return { reason: 'gain does not last' }

  const depth = neededDepth(new Position(fen), first.uci)
  if (depth <= 1) return { reason: 'too obvious' }
  // the same check the puzzle test makes, so every kept puzzle passes it
  const check = new Searcher().think(new Position(fen), { maxDepth: 5, timeMs: Infinity })
  if (moveToUci(check.move) !== first.uci) return { reason: 'engine disagrees' }
  return { fen, solution: [first.uci, reply.uci, second.uci], theme: 'material', level: depth >= 4 ? 3 : 2 }
}

// ---- exhaustive mate proofs, with no pruning that could miss a defence ----

// Does playing `m` force mate within `n` of the mover's moves?
export function isMatingMove(pos, m, n) {
  pos.makeMove(m)
  let ok = false
  // the last move has to give check, so most moves need no reply list at all
  if (n > 1 || pos.inCheck()) {
    const replies = pos.legalMoves()
    if (!replies.length) ok = pos.inCheck()
    else if (n > 1) {
      ok = replies.every(r => {
        pos.makeMove(r)
        const forced = pos.legalMoves().some(x => isMatingMove(pos, x, n - 1))
        pos.undoMove()
        return forced
      })
    }
  }
  pos.undoMove()
  return ok
}

export const matingMoves = (pos, n) => pos.legalMoves().filter(m => isMatingMove(pos, m, n))

// A mate in exactly `n` with one key move. The defender's replies in the stored line put up the
// longest resistance and leave one right answer (the final move may be any mate, as in the app).
function mateLine(pos, n, key) {
  if (n === 1) return [moveToUci(key)]
  pos.makeMove(key)
  let line = null
  for (const r of pos.legalMoves()) {
    pos.makeMove(r)
    const shorter = n > 2 && pos.legalMoves().some(x => isMatingMove(pos, x, n - 2))
    if (!shorter) {
      const next = matingMoves(pos, n - 1)
      if (next.length === 1 || (n === 2 && next.length)) {
        const rest = mateLine(pos, n - 1, next[0])
        if (rest) line = [moveToUci(key), moveToUci(r), ...rest]
      }
    }
    pos.undoMove()
    if (line) break
  }
  pos.undoMove()
  return line
}

export function buildMatePuzzle(fen) {
  let pos
  try { pos = new Position(fen) } catch { return { reason: 'bad fen' } }
  // cheap screen before the expensive proof
  const quick = new Searcher().think(pos, { maxDepth: 6, timeMs: 250 })
  if (!quick.move || !isMate(quick.score) || MATE - quick.score > 5) return { reason: 'no short mate' }
  if (matingMoves(pos, 1).length) return { reason: 'mate in one' }
  for (const n of [2, 3]) {
    const keys = matingMoves(pos, n)
    if (!keys.length) continue
    if (keys.length > 1) return { reason: 'several mates' }
    const solution = mateLine(pos, n, keys[0])
    if (!solution) return { reason: 'mate not unique' }
    return { fen, solution, theme: 'mate', mateIn: n, level: n }
  }
  return { reason: 'mate too deep' }
}

const keyOf = fen => fen.split(' ').slice(0, 4).join(' ')

// Weak, noisy self-play creates the kind of mistakes that tactics grow from.
export function* selfPlayPositions(games, rng = Math.random, { all = false } = {}) {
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
      // (mate hunting keeps them: that is where most mates are)
      if (ply >= 8 && (all || (!pos.inCheck() && Math.abs(material(pos)) <= 2))) yield game.fen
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
    : selfPlayPositions(Number(args.games || 10), Math.random, { all: !!args.mates })
  const deadline = Date.now() + Number(args.seconds || 240) * 1000
  for (const fen of source) {
    if (Date.now() > deadline || found.length >= limit) break
    if (seen.has(keyOf(fen))) continue
    seen.add(keyOf(fen))
    tried++
    const p = args.mates ? buildMatePuzzle(fen)
      : args.lines ? buildLinePuzzle(fen)
        : buildPuzzle(fen, { allowTrivial: !!args.fens })
    if (p.solution) found.push(p)
    else reasons[p.reason] = (reasons[p.reason] || 0) + 1
  }
  if (out) writeFileSync(out, JSON.stringify(found, null, 2) + '\n')
  console.log(`tried ${tried} positions, kept ${found.length}`, reasons)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
