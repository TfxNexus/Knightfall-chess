// One place that turns a request ({ type, startFen, moves, ... }) into a search result.
// Used by the Web Worker, and by the main thread as a fallback when workers are unavailable.
import { Game } from './game.js'
import { levelById } from './levels.js'
import { WHITE } from './constants.js'

export function handleRequest(searcher, data) {
  const { type, startFen, moves, level, depth, timeMs } = data
  const pos = Game.fromMoves(startFen, moves).pos
  const sign = pos.turn === WHITE ? 1 : -1 // convert scores to White's point of view
  if (type === 'best') {
    const r = searcher.think(pos, levelById(level))
    return {
      move: r.move && { from: r.move.from, to: r.move.to, promo: r.move.promo },
      score: sign * r.score,
      depth: r.depth,
    }
  }
  const r = searcher.think(pos, { maxDepth: depth || 4, timeMs: timeMs || 600 })
  return { score: sign * r.score, depth: r.depth }
}
