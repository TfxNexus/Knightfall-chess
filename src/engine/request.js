// One place that turns a request ({ type, startFen, moves, ... }) into a search result.
// Used by the Web Worker, and by the main thread as a fallback when workers are unavailable.
import { Game } from './game.js'
import { levelById } from './levels.js'
import { WHITE } from './constants.js'
import { bookMove } from './book.js'
import { allocateTime } from './timing.js'

const toWire = m => m && { from: m.from, to: m.to, promo: m.promo }

// `levels` is optional too: a map of level id to preset that replaces the built-in ones.
// `clock` is optional: { ms, incMs } for the side the engine plays, so it can budget its time.
export function handleRequest(searcher, data) {
  const { type, startFen, moves, level, depth, timeMs, clock, levels } = data
  const pos = Game.fromMoves(startFen, moves).pos
  const sign = pos.turn === WHITE ? 1 : -1 // convert scores to White's point of view
  if (type === 'best') {
    const lvl = (levels && levels[level]) || levelById(level) // `levels` lets the benchmark scale time limits
    if (lvl.book) {
      const m = bookMove(pos)
      if (m) return { move: toWire(m), score: 0, depth: 0, book: true }
    }
    const budget = allocateTime({ baseMs: lvl.timeMs, clock, ply: moves.length })
    const r = searcher.think(pos, { ...lvl, timeMs: budget })
    return { move: toWire(r.move), score: sign * r.score, depth: r.depth }
  }
  const r = searcher.think(pos, { maxDepth: depth || 4, timeMs: timeMs || 600, scored: true })
  // 'analyse' is like 'eval' but also returns the engine's preferred move, for game review
  if (type === 'analyse') return { move: toWire(r.move), score: sign * r.score, depth: r.depth }
  return { score: sign * r.score, depth: r.depth }
}
