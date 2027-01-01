// One place that turns a request ({ type, startFen, moves, ... }) into a search result.
// Used by the Web Worker, and by the main thread as a fallback when workers are unavailable.
import { Game } from './game.js'
import { levelById } from './levels.js'
import { WHITE } from './constants.js'
import { bookMove } from './book.js'
import { allocateTime } from './timing.js'
import { moveToSan } from './san.js'
import { countTree } from './tree.js'

const TREE_LIMIT = 1e6

const toWire = m => m && { from: m.from, to: m.to, promo: m.promo }

function lineToSan(pos, line) {
  const sans = line.map(m => { const san = moveToSan(pos, m); pos.makeMove(m); return san })
  line.forEach(() => pos.undoMove())
  return sans
}

// `onProgress` is optional: called after each finished depth of a 'best' search that asked to be
// watched (`watch: true`), with { depth, nodes, score, line } and the line in algebraic notation.
// `levels` is optional too: a map of level id to preset that replaces the built-in ones.
// `clock` is optional: { ms, incMs } for the side the engine plays, so it can budget its time.
export function handleRequest(searcher, data, onProgress) {
  const { type, startFen, moves, level, depth, timeMs, clock, levels, watch } = data
  const pos = Game.fromMoves(startFen, moves).pos
  const sign = pos.turn === WHITE ? 1 : -1 // convert scores to White's point of view
  if (type === 'best') {
    const lvl = (levels && levels[level]) || levelById(level) // `levels` lets the benchmark scale time limits
    if (lvl.book) {
      const m = bookMove(pos)
      if (m) return { move: toWire(m), score: 0, depth: 0, book: true }
    }
    const budget = allocateTime({ baseMs: lvl.timeMs, clock, ply: moves.length })
    const onDepth = watch && onProgress ? p => onProgress({ ...p, score: sign * p.score, line: lineToSan(pos, p.line) }) : null
    const r = searcher.think(pos, { ...lvl, timeMs: budget, onDepth })
    return { move: toWire(r.move), score: sign * r.score, depth: r.depth, nodes: r.nodes, forced: !!r.forced }
  }
  // 'explore' is for the page that explains the engine: a short search next to the size of the full tree
  if (type === 'explore') {
    const count = pos.legalMoves().length
    if (!count) return { moves: 0 }
    const r = searcher.think(pos, { maxDepth: 4, timeMs: 3000, scored: true })
    return {
      moves: count, depth: r.depth, nodes: r.nodes, score: sign * r.score, best: moveToSan(pos, r.move),
      full: countTree(pos, Math.max(1, r.depth), TREE_LIMIT), limit: TREE_LIMIT,
    }
  }
  const r = searcher.think(pos, { maxDepth: depth || 4, timeMs: timeMs || 600, scored: true })
  // 'analyse' is like 'eval' but also returns the engine's preferred move, for game review
  if (type === 'analyse') return { move: toWire(r.move), score: sign * r.score, depth: r.depth }
  return { score: sign * r.score, depth: r.depth }
}
