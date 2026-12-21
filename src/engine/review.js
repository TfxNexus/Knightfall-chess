// Game review: the engine looks at every position of a finished game, then each move is judged
// by how much it cost the player who made it. Pure functions plus one async loop that takes any
// `analyse` function, so it works with the Web Worker, the main thread or a test double.
import { Game } from './game.js'
import { Position } from './position.js'
import { moveToSan, moveToUci } from './san.js'
import { WHITE, parseSquare } from './constants.js'

export const CLASSES = ['best', 'good', 'inaccuracy', 'mistake', 'blunder']
const CP_LIMIT = 1500 // mate scores and huge leads are treated as about +/-15 pawns
const PROMO_TYPE = { n: 2, b: 3, r: 4, q: 5 }

// Centipawns to the chance of winning, as a percentage from the point of view of the side the
// score is for. This is the curve lichess uses, so a 3 pawn lead is worth a lot when the game is
// even and very little when it is already won.
export function winPercent(cp) {
  const c = Math.max(-CP_LIMIT, Math.min(CP_LIMIT, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

// Accuracy of one move from the winning chances it gave away (in percentage points).
export function moveAccuracy(loss) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))
}

// Judges a move by the winning chances it gave away. The engine's own choice is always "best".
export function classify(loss, isBest) {
  if (isBest || loss < 2) return 'best'
  if (loss < 6) return 'good'
  if (loss < 12) return 'inaccuracy'
  if (loss < 22) return 'mistake'
  return 'blunder'
}

const zeroCounts = () => Object.fromEntries(CLASSES.map(c => [c, 0]))

// evals[i] is the score (centipawns, White's point of view) of the position after i plies, and
// bests[i] the engine's preferred move there (UCI text or null). Both have one entry more than
// there are moves. `history` is the game's move list.
export function reviewFromEvals({ startFen, evals, bests, history }) {
  const moves = []
  const sums = { w: 0, b: 0 }
  const played = { w: 0, b: 0 }
  const counts = { w: zeroCounts(), b: zeroCounts() }
  for (let i = 0; i < history.length; i++) {
    const entry = history[i]
    const side = entry.moverColor === WHITE ? 'w' : 'b'
    const pov = e => (side === 'w' ? e : -e)
    const isBest = bests[i] === entry.uci
    const loss = isBest ? 0 : Math.max(0, winPercent(pov(evals[i])) - winPercent(pov(evals[i + 1])))
    const cls = classify(loss, isBest)

    let bestSan = null
    if (bests[i] && !isBest) {
      const pos = new Position(i === 0 ? startFen : history[i - 1].fen)
      const m = pos.findMove(parseSquare(bests[i].slice(0, 2)), parseSquare(bests[i].slice(2, 4)), PROMO_TYPE[bests[i][4]] || 0)
      if (m) bestSan = moveToSan(pos, m)
    }

    moves.push({ ply: i + 1, san: entry.san, color: side, cls, loss, bestUci: isBest ? null : bests[i], bestSan })
    counts[side][cls]++
    sums[side] += moveAccuracy(loss)
    played[side]++
  }
  const accuracy = { w: played.w ? sums.w / played.w : null, b: played.b ? sums.b / played.b : null }
  return { evals, moves, accuracy, counts }
}

// Analyses every position of a game. `analyse(movesSoFar)` must resolve to { move, score } where
// move is { from, to, promo } (or null) and score is in centipawns from White's point of view.
// Returns null if `isCancelled()` becomes true.
export async function runReview({ startFen, moves, analyse, onProgress, isCancelled }) {
  const game = Game.fromMoves(startFen, moves)
  const evals = []
  const bests = []
  for (let i = 0; i <= moves.length; i++) {
    if (isCancelled && isCancelled()) return null
    const r = await analyse(moves.slice(0, i))
    evals.push(r.score)
    bests.push(r.move ? moveToUci(r.move) : null)
    if (onProgress) onProgress(i + 1, moves.length + 1)
  }
  if (isCancelled && isCancelled()) return null
  return reviewFromEvals({ startFen, evals, bests, history: game.history })
}
