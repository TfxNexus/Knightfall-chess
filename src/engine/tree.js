// How many positions a full search to `depth` would visit, with nothing pruned.
// Gives up at `limit`, because the number can explode.
export function countTree(pos, depth, limit = 1e6) {
  const moves = pos.legalMoves()
  let total = moves.length
  if (depth > 1) {
    for (const m of moves) {
      if (total >= limit) break
      pos.makeMove(m)
      total += countTree(pos, depth - 1, limit - total)
      pos.undoMove()
    }
  }
  return Math.min(total, limit)
}
