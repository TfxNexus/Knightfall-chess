import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE } from './constants.js'

export const VALUE = [0, 100, 320, 330, 500, 900, 0]

// Piece-square tables, written from White's point of view (first row is rank 8).
const PST = {
  [PAWN]: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0],
  [KNIGHT]: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50],
  [BISHOP]: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20],
  [ROOK]: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0],
  [QUEEN]: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20],
}
const KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20]
const KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50]

const PASSED_BONUS = [0, 5, 10, 20, 35, 60, 100, 0]

// Static evaluation in centipawns from the side to move's point of view.
export function evaluate(pos) {
  const b = pos.board
  let score = 0
  let npm = 0 // non-pawn material of both sides, decides the game phase
  const pawnFiles = [new Int8Array(8), new Int8Array(8)] // pawns per file for white/black
  const pawnRanks = [[], []]
  const bishops = [0, 0]
  const kingSq = pos.kings

  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue }
    const p = b[s]
    if (!p) continue
    const type = Math.abs(p)
    const white = p > 0
    const file = s & 7, rank = s >> 4
    const idx = white ? (7 - rank) * 8 + file : rank * 8 + file
    if (type === KING) continue
    const v = VALUE[type] + PST[type][idx]
    score += white ? v : -v
    if (type === PAWN) {
      const side = white ? 0 : 1
      pawnFiles[side][file]++
      pawnRanks[side].push([file, white ? rank : 7 - rank])
    } else {
      npm += VALUE[type]
      if (type === BISHOP) bishops[white ? 0 : 1]++
    }
  }

  // king: blend middlegame and endgame tables
  const phase = Math.min(1, npm / 4800)
  for (const side of [0, 1]) {
    const s = kingSq[side]
    const idx = side === 0 ? (7 - (s >> 4)) * 8 + (s & 7) : (s >> 4) * 8 + (s & 7)
    const v = Math.round(KING_MID[idx] * phase + KING_END[idx] * (1 - phase))
    score += side === 0 ? v : -v
  }

  if (bishops[0] >= 2) score += 30
  if (bishops[1] >= 2) score -= 30

  // pawn structure
  for (const side of [0, 1]) {
    const sign = side === 0 ? 1 : -1
    const mine = pawnFiles[side], theirs = pawnFiles[1 - side]
    for (let f = 0; f < 8; f++) {
      if (mine[f] > 1) score -= sign * 12 * (mine[f] - 1)
      if (mine[f] && !(f > 0 && mine[f - 1]) && !(f < 7 && mine[f + 1])) score -= sign * 12
    }
    for (const [file, adv] of pawnRanks[side]) {
      let passed = true
      for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1) && passed; f++) {
        if (!theirs[f]) continue
        // any enemy pawn on these files ahead of us blocks the pawn from being passed
        for (const [ef, er] of pawnRanks[1 - side]) {
          if (ef === f && 7 - er > adv) { passed = false; break }
        }
      }
      if (passed) score += sign * PASSED_BONUS[adv]
    }
  }

  return pos.turn === WHITE ? score : -score
}
