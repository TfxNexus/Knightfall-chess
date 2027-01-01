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

const ROOK_SEVENTH = 20

const distance = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)))

// ---- mobility, king safety and rook placement ----
const KNIGHT_OFFSETS = [33, 31, 18, 14, -33, -31, -18, -14]
const BISHOP_DIRS = [17, 15, -17, -15]
const ROOK_DIRS = [1, -1, 16, -16]
const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS]
// a piece is worth more when it has room: centipawns per square above a typical count
const MOBILITY = { [KNIGHT]: [4, 4], [BISHOP]: [6, 4], [ROOK]: [6, 2], [QUEEN]: [12, 1] } // [typical, weight]
const TROPISM = { [KNIGHT]: 2, [BISHOP]: 2, [ROOK]: 3, [QUEEN]: 5 } // how dangerous a piece near the king is
const ROOK_OPEN = 20, ROOK_SEMI = 10
const SHIELD_NEAR = 12, SHIELD_FAR = 6, SHIELD_MISSING = -10, SHIELD_OPEN_FILE = -10

// Squares a piece can move to, counting captures and stopping at blockers. Ignores pins and checks.
function mobility(b, s, type, white) {
  let n = 0
  if (type === KNIGHT) {
    for (const o of KNIGHT_OFFSETS) {
      const t = s + o
      if (t & 0x88) continue
      const q = b[t]
      if (q === 0 || (q > 0) !== white) n++
    }
    return n
  }
  const dirs = type === BISHOP ? BISHOP_DIRS : type === ROOK ? ROOK_DIRS : QUEEN_DIRS
  for (const d of dirs) {
    for (let t = s + d; !(t & 0x88); t += d) {
      const q = b[t]
      if (q === 0) { n++; continue }
      if ((q > 0) !== white) n++
      break
    }
  }
  return n
}

// Pawns shielding the king, from the king's own point of view. Positive is safe.
function pawnShield(b, ks, white, mine, theirs) {
  const kf = ks & 7, fwd = white ? 16 : -16, pawn = white ? PAWN : -PAWN
  let score = 0
  for (let f = Math.max(0, kf - 1); f <= Math.min(7, kf + 1); f++) {
    const one = ks - kf + f + fwd, two = one + fwd
    if (!(one & 0x88) && b[one] === pawn) score += SHIELD_NEAR
    else if (!(two & 0x88) && b[two] === pawn) score += SHIELD_FAR
    else {
      score += SHIELD_MISSING
      if (!mine[f] && !theirs[f]) score += SHIELD_OPEN_FILE
    }
  }
  return score
}

// Scratch space for the pieces found in the board scan, reused between calls.
const PSQ = new Int16Array(32), PTY = new Int8Array(32), PWH = new Uint8Array(32)

// Static evaluation in centipawns from the side to move's point of view.
// `parts` is optional: an object from `explain` that collects how much each idea adds for White.
export function evaluate(pos, parts = null) {
  const b = pos.board
  let score = 0
  let npm = 0 // non-pawn material of both sides, decides the game phase
  const pawnFiles = [new Int8Array(8), new Int8Array(8)] // pawns per file for white/black
  const pawnRanks = [[], []]
  const bishops = [0, 0]
  const material = [0, 0]
  const kingSq = pos.kings
  let npieces = 0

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
    if (parts) {
      parts.material += white ? VALUE[type] : -VALUE[type]
      parts.placement += white ? PST[type][idx] : -PST[type][idx]
    }
    material[white ? 0 : 1] += VALUE[type]
    if (type !== PAWN && npieces < 32) {
      PSQ[npieces] = s; PTY[npieces] = type; PWH[npieces] = white ? 1 : 0; npieces++
    }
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
    if (parts) parts.placement += side === 0 ? v : -v
  }

  // mobility, rooks on open files and attackers near each king
  const danger = [0, 0] // how much the enemy pieces threaten the king of side 0 (white) and 1 (black)
  for (let i = 0; i < npieces; i++) {
    const s = PSQ[i], type = PTY[i], white = PWH[i] === 1
    const sign = white ? 1 : -1
    const [typical, weight] = MOBILITY[type]
    const room = sign * (mobility(b, s, type, white) - typical) * weight
    score += room
    if (parts) parts.activity += room
    if (type === ROOK) {
      const before = score
      const own = pawnFiles[white ? 0 : 1][s & 7], enemy = pawnFiles[white ? 1 : 0][s & 7]
      if (!own) score += sign * (enemy ? ROOK_SEMI : ROOK_OPEN)
      // on the seventh rank a rook attacks pawns or boxes the king in
      const rank = white ? s >> 4 : 7 - (s >> 4)
      const theirKing = kingSq[white ? 1 : 0] >> 4
      if (rank === 6 && (pawnRanks[white ? 1 : 0].some(([, adv]) => adv === 1) || theirKing === (white ? 7 : 0))) score += sign * ROOK_SEVENTH
      if (parts) parts.rooks += score - before
    }
    const ek = kingSq[white ? 1 : 0] // the king this piece is aiming at
    const dist = Math.max(Math.abs((s & 7) - (ek & 7)), Math.abs((s >> 4) - (ek >> 4)))
    if (dist < 4) danger[white ? 1 : 0] += TROPISM[type] * (4 - dist)
  }
  for (const side of [0, 1]) {
    const white = side === 0
    const safety = pawnShield(b, kingSq[side], white, pawnFiles[side], pawnFiles[1 - side]) - danger[side]
    const v = Math.round(safety * phase)
    score += white ? v : -v
    if (parts) parts.king += white ? v : -v
  }

  if (bishops[0] >= 2) score += 30
  if (bishops[1] >= 2) score -= 30
  if (parts) parts.bishops = (bishops[0] >= 2 ? 30 : 0) - (bishops[1] >= 2 ? 30 : 0)

  // pawn structure
  const beforePawns = score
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
      if (!passed) continue
      // passed pawns matter more as pieces come off, and then the kings decide their fate
      let bonus = PASSED_BONUS[adv] * (1.5 - phase)
      if (adv >= 3) {
        const stop = (side === 0 ? adv + 1 : 6 - adv) * 16 + file
        bonus += (5 * distance(kingSq[1 - side], stop) - 3 * distance(kingSq[side], stop)) * (adv - 2) * (1 - phase)
      }
      score += sign * Math.round(bonus)
    }
  }

  if (parts) parts.pawns = score - beforePawns

  // mop up: against a king with no pawns, push it to the edge and bring our own king closer
  for (const side of [0, 1]) {
    const other = 1 - side
    if (pawnRanks[other].length || material[side] - material[other] < 500) continue
    const k = kingSq[other]
    const fromCentre = Math.max(3 - (k & 7), (k & 7) - 4) + Math.max(3 - (k >> 4), (k >> 4) - 4)
    const push = (side === 0 ? 1 : -1) * (10 * fromCentre + 4 * (7 - distance(kingSq[0], kingSq[1])))
    score += push
    if (parts) parts.chase += push
  }

  return pos.turn === WHITE ? score : -score
}

// The same evaluation split into the ideas behind it, in centipawns from White's point of view.
// The parts always add up to the score.
export function explain(pos) {
  const parts = { material: 0, placement: 0, activity: 0, rooks: 0, king: 0, bishops: 0, pawns: 0, chase: 0 }
  const score = evaluate(pos, parts)
  return { score: pos.turn === WHITE ? score : -score, parts }
}
