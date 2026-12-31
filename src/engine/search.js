import { PAWN, KING, F_CAPTURE, F_PROMO } from './constants.js'
import { evaluate, VALUE } from './evaluate.js'
import { moveToUci } from './san.js'

export const MATE = 30000
const INF = 32000
const TT_EXACT = 0, TT_LOWER = 1, TT_UPPER = 2
const MAX_PLY = 64

class Timeout extends Error {}

// Iterative deepening alpha-beta search with a transposition table, quiescence,
// null-move pruning, late move reductions, killer moves and the history heuristic.
export class Searcher {
  constructor() {
    this.tt = new Map()
    this.killers = Array.from({ length: MAX_PLY + 2 }, () => [null, null])
    this.history = new Int32Array(13 * 128)
    this.nodes = 0
    this.deadline = Infinity
  }

  ordered(moves, ttMove, ply) {
    for (const m of moves) {
      let s = 0
      if (ttMove && m.from === ttMove.from && m.to === ttMove.to && m.promo === ttMove.promo) s = 1e7
      else if (m.captured) s = 1e6 + VALUE[Math.abs(m.captured)] * 10 - VALUE[Math.abs(m.piece)] / 10
      else if (m.promo) s = 9e5 + m.promo
      else {
        const k = this.killers[ply]
        if (k[0] && k[0].from === m.from && k[0].to === m.to) s = 8e5
        else if (k[1] && k[1].from === m.from && k[1].to === m.to) s = 7e5
        else s = this.history[(m.piece + 6) * 128 + m.to]
      }
      m.score = s
    }
    return moves.sort((a, b) => b.score - a.score)
  }

  // Takes back everything played since the search began. A search can be cut off in the middle
  // of a null move, which is stored as null on the move stack and needs undoNull instead.
  unwind(pos) {
    while (pos.moveStack.length > this.baseLen) {
      if (pos.moveStack[pos.moveStack.length - 1] === null) pos.undoNull()
      else pos.undoMove()
    }
  }

  checkTime() {
    if ((this.nodes & 2047) === 0 && Date.now() > this.deadline) throw new Timeout()
  }

  quiesce(pos, alpha, beta, ply) {
    this.nodes++
    this.checkTime()
    const stand = evaluate(pos)
    if (ply >= MAX_PLY) return stand
    if (stand >= beta) return beta
    if (stand > alpha) alpha = stand
    const us = pos.turn
    const moves = this.ordered(pos.pseudoMoves(true), null, ply)
    for (const m of moves) {
      // delta pruning: skip captures that cannot raise alpha even with a margin
      if (!(m.flags & F_PROMO) && stand + VALUE[Math.abs(m.captured)] + 200 < alpha) continue
      pos.makeMove(m)
      if (pos.isAttacked(pos.kings[us === 1 ? 0 : 1], -us)) { pos.undoMove(); continue }
      const score = -this.quiesce(pos, -beta, -alpha, ply + 1)
      pos.undoMove()
      if (score >= beta) return beta
      if (score > alpha) alpha = score
    }
    return alpha
  }

  hasPieces(pos) {
    const us = pos.turn
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue }
      const p = pos.board[s]
      if (p * us > 0 && Math.abs(p) !== PAWN && Math.abs(p) !== KING) return true
    }
    return false
  }

  search(pos, depth, alpha, beta, ply, allowNull) {
    this.nodes++
    this.checkTime()
    if (ply > 0) {
      if (pos.halfmove >= 100 || pos.isRepetition(2) || pos.insufficientMaterial()) return 0
    }
    const inCheck = pos.inCheck()
    if (inCheck && ply < MAX_PLY) depth++
    if (depth <= 0 || ply >= MAX_PLY) return this.quiesce(pos, alpha, beta, ply)

    // mate distance pruning
    alpha = Math.max(alpha, -MATE + ply)
    beta = Math.min(beta, MATE - ply - 1)
    if (alpha >= beta) return alpha

    const key = pos.key()
    const entry = this.tt.get(key)
    let ttMove = null
    if (entry) {
      ttMove = entry.move
      if (entry.depth >= depth && ply > 0) {
        let s = entry.score
        if (s > MATE - 200) s -= ply
        else if (s < -MATE + 200) s += ply
        if (entry.flag === TT_EXACT) return s
        if (entry.flag === TT_LOWER && s >= beta) return s
        if (entry.flag === TT_UPPER && s <= alpha) return s
      }
    }

    if (allowNull && !inCheck && depth >= 3 && beta < MATE - 200 && this.hasPieces(pos) && evaluate(pos) >= beta) {
      pos.makeNull()
      const s = -this.search(pos, depth - 3, -beta, -beta + 1, ply + 1, false)
      pos.undoNull()
      if (s >= beta) return beta
    }

    const moves = this.ordered(pos.legalMoves(), ttMove, ply)
    if (!moves.length) return inCheck ? -MATE + ply : 0

    const origAlpha = alpha
    let best = -INF, bestMove = null
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]
      const quiet = !(m.flags & (F_CAPTURE | F_PROMO))
      pos.makeMove(m)
      let score
      if (i >= 4 && depth >= 3 && quiet && !inCheck) {
        score = -this.search(pos, depth - 2, -alpha - 1, -alpha, ply + 1, true)
        if (score > alpha) score = -this.search(pos, depth - 1, -beta, -alpha, ply + 1, true)
      } else {
        score = -this.search(pos, depth - 1, -beta, -alpha, ply + 1, true)
      }
      pos.undoMove()
      if (score > best) { best = score; bestMove = m }
      if (score > alpha) {
        alpha = score
        if (alpha >= beta) {
          if (quiet) {
            const k = this.killers[ply]
            if (!k[0] || k[0].from !== m.from || k[0].to !== m.to) { k[1] = k[0]; k[0] = m }
            this.history[(m.piece + 6) * 128 + m.to] += depth * depth
          }
          break
        }
      }
    }

    let stored = best
    if (stored > MATE - 200) stored += ply
    else if (stored < -MATE + 200) stored -= ply
    const flag = best <= origAlpha ? TT_UPPER : best >= beta ? TT_LOWER : TT_EXACT
    if (this.tt.size > 400000) this.tt.clear()
    this.tt.set(key, { depth, score: stored, flag, move: bestMove })
    return best
  }

  // The line the engine expects after `first`, read back from the transposition table.
  expectedLine(pos, first, length) {
    const line = []
    let m = first
    while (m) {
      pos.makeMove(m)
      line.push(m)
      if (line.length >= length || pos.isRepetition(2)) break
      const next = this.tt.get(pos.key())?.move
      m = next && pos.legalMoves().find(o => o.from === next.from && o.to === next.to && o.promo === next.promo)
    }
    for (let i = 0; i < line.length; i++) pos.undoMove()
    return line
  }

  // `onDepth` is optional and called after every finished depth with { depth, nodes, score, line }.
  // Returns { move, score, depth, nodes } with score in centipawns for the side to move.
  think(pos, { maxDepth = 4, timeMs = 1000, noise = 0, blunder = 0, scored: wantScore = false, onDepth = null } = {}) {
    this.nodes = 0
    this.baseLen = pos.moveStack.length
    this.startedAt = Date.now()
    this.deadline = this.startedAt + timeMs
    this.killers.forEach(k => { k[0] = k[1] = null })
    this.history.fill(0)
    const root = pos.legalMoves()
    if (!root.length) return { move: null, score: pos.inCheck() ? -MATE : 0, depth: 0, nodes: 0 }
    // with only one legal move there is nothing to choose, but its score still needs a search
    if (root.length === 1 && !wantScore) {
      return { move: root[0], score: evaluate(pos), depth: 0, nodes: 0, forced: true }
    }
    if (blunder && Math.random() < blunder) {
      return { move: root[Math.floor(Math.random() * root.length)], score: 0, depth: 0, nodes: 0 }
    }

    let best = { move: root[0], score: -INF, depth: 0 }
    let ordered = this.ordered(root, null, 0)
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        let alpha = -INF
        const scored = []
        for (const m of ordered) {
          pos.makeMove(m)
          // With noise, every root move needs an exact score, so search the full window.
          const s = -this.search(pos, depth - 1, -INF, noise ? INF : -alpha, 1, true)
          pos.undoMove()
          scored.push({ m, s })
          if (!noise && s > alpha) alpha = s
        }
        scored.sort((a, b) => b.s - a.s)
        ordered = scored.map(x => x.m)
        let pick = scored[0]
        if (noise) {
          let top = -INF
          for (const x of scored) {
            const j = x.s + (Math.random() * 2 - 1) * noise
            if (j > top) { top = j; pick = x }
          }
        }
        best = { move: pick.m, score: scored[0].s, depth }
        if (onDepth) onDepth({ depth, nodes: this.nodes, score: pick.s, line: this.expectedLine(pos, pick.m, Math.min(depth, 6)) })
        if (Math.abs(scored[0].s) > MATE - 200) break // forced mate found
        // The next depth usually takes several times longer than this one, so when about half the
        // time is gone it is better to move now than to be cut off halfway through a deeper search.
        if (!noise && Date.now() - this.startedAt > timeMs * 0.5) break
      }
    } catch (e) {
      if (!(e instanceof Timeout)) throw e
      this.unwind(pos) // restore the position after an interrupted search
    }
    // cut off before depth 1 finished: the static score is better than a fake "mated"
    if (best.depth === 0) best.score = evaluate(pos)
    return { ...best, nodes: this.nodes }
  }
}

// Convenience wrapper that also guards against the search leaving the position dirty.
export function findBestMove(pos, opts) {
  return new Searcher().think(pos, opts)
}

export function createSearcher() { return new Searcher() }
export { moveToUci }
