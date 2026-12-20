import {
  WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
  F_CAPTURE, F_EP, F_KCASTLE, F_QCASTLE, F_DOUBLE, F_PROMO,
  C_WK, C_WQ, C_BK, C_BQ, START_FEN, PIECE_CHARS, CHAR_PIECES,
  squareName, parseSquare, onBoard,
} from './constants.js'

const KNIGHT_OFFSETS = [33, 31, 18, 14, -33, -31, -18, -14]
const KING_OFFSETS = [1, -1, 16, -16, 17, 15, -17, -15]
const BISHOP_DIRS = [17, 15, -17, -15]
const ROOK_DIRS = [1, -1, 16, -16]

// Which castling rights survive a move that touches each square.
const CASTLE_MASK = new Uint8Array(128).fill(15)
CASTLE_MASK[0x00] = 15 & ~C_WQ
CASTLE_MASK[0x07] = 15 & ~C_WK
CASTLE_MASK[0x04] = 15 & ~(C_WK | C_WQ)
CASTLE_MASK[0x70] = 15 & ~C_BQ
CASTLE_MASK[0x77] = 15 & ~C_BK
CASTLE_MASK[0x74] = 15 & ~(C_BK | C_BQ)

// Zobrist hashing. Two 32-bit halves, combined into one safe integer (21 + 32 bits).
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0)
  }
}
const rng = mulberry32(0xC0FFEE)
const rand = () => [rng() & 0x1FFFFF, rng()]
const Z_PIECE = Array.from({ length: 13 * 128 }, rand)
const Z_TURN = rand()
const Z_CASTLE = Array.from({ length: 16 }, rand)
const Z_EP = Array.from({ length: 8 }, rand)

export class Position {
  constructor(fen = START_FEN) {
    this.board = new Int8Array(128)
    this.turn = WHITE
    this.castling = 0
    this.ep = -1
    this.halfmove = 0
    this.fullmove = 1
    this.kings = [0, 0] // index 0 white, 1 black
    this.hi = 0
    this.lo = 0
    this.undoStack = []
    this.hashStack = []
    this.moveStack = []
    this.load(fen)
  }

  // ---------- FEN ----------
  load(fen) {
    const parts = fen.trim().split(/\s+/)
    if (parts.length < 4) throw new Error('FEN needs at least 4 fields')
    const rows = parts[0].split('/')
    if (rows.length !== 8) throw new Error('FEN board needs 8 ranks')
    this.board.fill(0)
    const kingCount = { 1: 0, [-1]: 0 }
    for (let r = 0; r < 8; r++) {
      let file = 0
      for (const ch of rows[r]) {
        if (/[1-8]/.test(ch)) { file += Number(ch); continue }
        const type = CHAR_PIECES[ch.toLowerCase()]
        if (!type || file > 7) throw new Error('Bad FEN board')
        const color = ch === ch.toUpperCase() ? WHITE : BLACK
        const s = (7 - r) * 16 + file
        this.board[s] = type * color
        if (type === KING) { this.kings[color === WHITE ? 0 : 1] = s; kingCount[color]++ }
        file++
      }
      if (file !== 8) throw new Error('Bad FEN rank length')
    }
    if (kingCount[1] !== 1 || kingCount[-1] !== 1) throw new Error('Each side needs exactly one king')
    this.turn = parts[1] === 'b' ? BLACK : WHITE
    if (parts[1] !== 'w' && parts[1] !== 'b') throw new Error('Bad side to move')
    this.castling = 0
    if (parts[2].includes('K')) this.castling |= C_WK
    if (parts[2].includes('Q')) this.castling |= C_WQ
    if (parts[2].includes('k')) this.castling |= C_BK
    if (parts[2].includes('q')) this.castling |= C_BQ
    this.ep = parts[3] === '-' ? -1 : parseSquare(parts[3])
    this.halfmove = parts[4] ? parseInt(parts[4], 10) || 0 : 0
    this.fullmove = parts[5] ? parseInt(parts[5], 10) || 1 : 1
    // Drop castling rights that the piece placement cannot support.
    const b = this.board
    if (b[0x04] !== KING) this.castling &= ~(C_WK | C_WQ)
    if (b[0x74] !== -KING) this.castling &= ~(C_BK | C_BQ)
    if (b[0x07] !== ROOK) this.castling &= ~C_WK
    if (b[0x00] !== ROOK) this.castling &= ~C_WQ
    if (b[0x77] !== -ROOK) this.castling &= ~C_BK
    if (b[0x70] !== -ROOK) this.castling &= ~C_BQ
    // The side that just moved must not be in check.
    if (this.isAttacked(this.kings[this.turn === WHITE ? 1 : 0], this.turn)) {
      throw new Error('Side not to move is in check')
    }
    this.undoStack = []
    this.moveStack = []
    this.computeHash()
    this.hashStack = [this.key()]
  }

  fen() {
    let out = ''
    for (let r = 7; r >= 0; r--) {
      let empty = 0
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 16 + f]
        if (!p) { empty++; continue }
        if (empty) { out += empty; empty = 0 }
        const ch = PIECE_CHARS[Math.abs(p)]
        out += p > 0 ? ch.toUpperCase() : ch
      }
      if (empty) out += empty
      if (r) out += '/'
    }
    let c = ''
    if (this.castling & C_WK) c += 'K'
    if (this.castling & C_WQ) c += 'Q'
    if (this.castling & C_BK) c += 'k'
    if (this.castling & C_BQ) c += 'q'
    const ep = this.ep >= 0 && this.epCapturable() ? squareName(this.ep) : '-'
    return `${out} ${this.turn === WHITE ? 'w' : 'b'} ${c || '-'} ${ep} ${this.halfmove} ${this.fullmove}`
  }

  // ---------- hashing ----------
  epCapturable() {
    if (this.ep < 0) return false
    const pawn = PAWN * this.turn
    const behind = this.turn === WHITE ? -16 : 16
    const a = this.ep + behind - 1
    const c = this.ep + behind + 1
    return (onBoard(a) && this.board[a] === pawn) || (onBoard(c) && this.board[c] === pawn)
  }

  computeHash() {
    let hi = 0, lo = 0
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue
      const p = this.board[s]
      if (p) { const z = Z_PIECE[(p + 6) * 128 + s]; hi ^= z[0]; lo ^= z[1] }
    }
    if (this.turn === BLACK) { hi ^= Z_TURN[0]; lo ^= Z_TURN[1] }
    hi ^= Z_CASTLE[this.castling][0]; lo ^= Z_CASTLE[this.castling][1]
    if (this.epCapturable()) { const z = Z_EP[this.ep & 7]; hi ^= z[0]; lo ^= z[1] }
    this.hi = hi
    this.lo = lo >>> 0
  }

  key() { return this.hi * 4294967296 + this.lo }

  // ---------- attacks ----------
  // Is square `s` attacked by pieces of color `by`?
  isAttacked(s, by) {
    const b = this.board
    // pawns
    const pd = by === WHITE ? -16 : 16
    let t = s + pd - 1
    if (onBoard(t) && b[t] === PAWN * by) return true
    t = s + pd + 1
    if (onBoard(t) && b[t] === PAWN * by) return true
    for (const o of KNIGHT_OFFSETS) {
      t = s + o
      if (onBoard(t) && b[t] === KNIGHT * by) return true
    }
    for (const o of KING_OFFSETS) {
      t = s + o
      if (onBoard(t) && b[t] === KING * by) return true
    }
    for (const d of BISHOP_DIRS) {
      t = s + d
      while (onBoard(t)) {
        const p = b[t]
        if (p) { if (p === BISHOP * by || p === QUEEN * by) return true; break }
        t += d
      }
    }
    for (const d of ROOK_DIRS) {
      t = s + d
      while (onBoard(t)) {
        const p = b[t]
        if (p) { if (p === ROOK * by || p === QUEEN * by) return true; break }
        t += d
      }
    }
    return false
  }

  inCheck(color = this.turn) {
    return this.isAttacked(this.kings[color === WHITE ? 0 : 1], -color)
  }

  // ---------- move generation ----------
  // Pseudo-legal moves. With `capturesOnly` it returns captures and promotions (for quiescence).
  pseudoMoves(capturesOnly = false) {
    const moves = []
    const b = this.board
    const us = this.turn
    const push = (from, to, piece, captured, flags, promo = 0) => {
      moves.push({ from, to, piece, captured, flags, promo, score: 0 })
    }
    for (let from = 0; from < 128; from++) {
      if (from & 0x88) { from += 7; continue }
      const piece = b[from]
      if (!piece || piece * us < 0) continue
      const type = Math.abs(piece)
      if (type === PAWN) {
        const dir = us === WHITE ? 16 : -16
        const startRank = us === WHITE ? 1 : 6
        const promoRank = us === WHITE ? 7 : 0
        const to1 = from + dir
        if (onBoard(to1) && !b[to1]) {
          if ((to1 >> 4) === promoRank) {
            for (const p of [QUEEN, ROOK, BISHOP, KNIGHT]) push(from, to1, piece, 0, F_PROMO, p)
          } else if (!capturesOnly) {
            push(from, to1, piece, 0, 0)
            const to2 = to1 + dir
            if ((from >> 4) === startRank && !b[to2]) push(from, to2, piece, 0, F_DOUBLE)
          }
        }
        for (const cd of [dir - 1, dir + 1]) {
          const to = from + cd
          if (!onBoard(to)) continue
          const target = b[to]
          if (target && target * us < 0) {
            if ((to >> 4) === promoRank) {
              for (const p of [QUEEN, ROOK, BISHOP, KNIGHT]) push(from, to, piece, target, F_CAPTURE | F_PROMO, p)
            } else push(from, to, piece, target, F_CAPTURE)
          } else if (to === this.ep && !target) {
            push(from, to, piece, -PAWN * us, F_CAPTURE | F_EP)
          }
        }
      } else if (type === KNIGHT || type === KING) {
        const offs = type === KNIGHT ? KNIGHT_OFFSETS : KING_OFFSETS
        for (const o of offs) {
          const to = from + o
          if (!onBoard(to)) continue
          const target = b[to]
          if (!target) { if (!capturesOnly) push(from, to, piece, 0, 0) }
          else if (target * us < 0) push(from, to, piece, target, F_CAPTURE)
        }
        if (type === KING && !capturesOnly) this.genCastles(from, us, push)
      } else {
        const dirs = type === BISHOP ? BISHOP_DIRS : type === ROOK ? ROOK_DIRS : KING_OFFSETS
        for (const d of dirs) {
          let to = from + d
          while (onBoard(to)) {
            const target = b[to]
            if (!target) { if (!capturesOnly) push(from, to, piece, 0, 0) }
            else {
              if (target * us < 0) push(from, to, piece, target, F_CAPTURE)
              break
            }
            to += d
          }
        }
      }
    }
    return moves
  }

  genCastles(from, us, push) {
    const b = this.board
    const home = us === WHITE ? 0x04 : 0x74
    if (from !== home) return
    const them = -us
    const kRight = us === WHITE ? C_WK : C_BK
    const qRight = us === WHITE ? C_WQ : C_BQ
    if (!(this.castling & (kRight | qRight))) return
    if (this.isAttacked(from, them)) return
    if ((this.castling & kRight) && !b[from + 1] && !b[from + 2] && b[from + 3] === ROOK * us &&
        !this.isAttacked(from + 1, them)) {
      push(from, from + 2, KING * us, 0, F_KCASTLE)
    }
    if ((this.castling & qRight) && !b[from - 1] && !b[from - 2] && !b[from - 3] && b[from - 4] === ROOK * us &&
        !this.isAttacked(from - 1, them)) {
      push(from, from - 2, KING * us, 0, F_QCASTLE)
    }
  }

  legalMoves(capturesOnly = false) {
    const out = []
    const us = this.turn
    for (const m of this.pseudoMoves(capturesOnly)) {
      this.makeMove(m)
      if (!this.isAttacked(this.kings[us === WHITE ? 0 : 1], -us)) out.push(m)
      this.undoMove()
    }
    return out
  }

  // ---------- make / unmake ----------
  xorPiece(p, s) {
    const z = Z_PIECE[(p + 6) * 128 + s]
    this.hi ^= z[0]; this.lo = (this.lo ^ z[1]) >>> 0
  }

  xorState() {
    let z = Z_CASTLE[this.castling]
    this.hi ^= z[0]; this.lo = (this.lo ^ z[1]) >>> 0
    if (this.epCapturable()) { z = Z_EP[this.ep & 7]; this.hi ^= z[0]; this.lo = (this.lo ^ z[1]) >>> 0 }
  }

  makeMove(m) {
    const b = this.board
    const us = this.turn
    this.undoStack.push({
      castling: this.castling, ep: this.ep, halfmove: this.halfmove,
      fullmove: this.fullmove, hi: this.hi, lo: this.lo,
    })
    this.xorState() // remove old castling/ep keys
    b[m.from] = 0
    this.xorPiece(m.piece, m.from)
    if (m.flags & F_EP) {
      const capSq = m.to - (us === WHITE ? 16 : -16)
      this.xorPiece(b[capSq], capSq)
      b[capSq] = 0
    } else if (m.captured) {
      this.xorPiece(m.captured, m.to)
    }
    const placed = m.promo ? m.promo * us : m.piece
    b[m.to] = placed
    this.xorPiece(placed, m.to)
    if (m.flags & F_KCASTLE) {
      const rf = m.to + 1, rt = m.to - 1
      const rook = b[rf]
      b[rf] = 0; b[rt] = rook
      this.xorPiece(rook, rf); this.xorPiece(rook, rt)
    } else if (m.flags & F_QCASTLE) {
      const rf = m.to - 2, rt = m.to + 1
      const rook = b[rf]
      b[rf] = 0; b[rt] = rook
      this.xorPiece(rook, rf); this.xorPiece(rook, rt)
    }
    if (Math.abs(m.piece) === KING) this.kings[us === WHITE ? 0 : 1] = m.to
    this.castling &= CASTLE_MASK[m.from] & CASTLE_MASK[m.to]
    this.ep = (m.flags & F_DOUBLE) ? (m.from + m.to) >> 1 : -1
    this.halfmove = (Math.abs(m.piece) === PAWN || m.captured) ? 0 : this.halfmove + 1
    if (us === BLACK) this.fullmove++
    this.turn = -us
    this.hi ^= Z_TURN[0]; this.lo = (this.lo ^ Z_TURN[1]) >>> 0
    this.xorState() // add new castling/ep keys
    this.moveStack.push(m)
    this.hashStack.push(this.key())
  }

  undoMove() {
    const m = this.moveStack.pop()
    const u = this.undoStack.pop()
    this.hashStack.pop()
    const b = this.board
    this.turn = -this.turn
    const us = this.turn
    b[m.from] = m.piece
    if (m.flags & F_EP) {
      b[m.to] = 0
      b[m.to - (us === WHITE ? 16 : -16)] = -PAWN * us
    } else {
      b[m.to] = m.captured
    }
    if (m.flags & F_KCASTLE) { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = 0 }
    else if (m.flags & F_QCASTLE) { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = 0 }
    if (Math.abs(m.piece) === KING) this.kings[us === WHITE ? 0 : 1] = m.from
    this.castling = u.castling; this.ep = u.ep; this.halfmove = u.halfmove
    this.fullmove = u.fullmove; this.hi = u.hi; this.lo = u.lo
  }

  // Null move for search pruning
  makeNull() {
    this.undoStack.push({ castling: this.castling, ep: this.ep, halfmove: this.halfmove, fullmove: this.fullmove, hi: this.hi, lo: this.lo })
    this.xorState()
    this.ep = -1
    this.turn = -this.turn
    this.hi ^= Z_TURN[0]; this.lo = (this.lo ^ Z_TURN[1]) >>> 0
    this.xorState()
    this.moveStack.push(null)
    this.hashStack.push(this.key())
  }

  undoNull() {
    this.moveStack.pop()
    const u = this.undoStack.pop()
    this.hashStack.pop()
    this.turn = -this.turn
    this.castling = u.castling; this.ep = u.ep; this.halfmove = u.halfmove
    this.fullmove = u.fullmove; this.hi = u.hi; this.lo = u.lo
  }

  // ---------- helpers ----------
  findMove(from, to, promo = 0) {
    return this.legalMoves().find(m => m.from === from && m.to === to && (m.promo || 0) === (promo || 0)) || null
  }

  isRepetition(count = 2) {
    const k = this.hashStack[this.hashStack.length - 1]
    let seen = 0
    const limit = Math.max(0, this.hashStack.length - 1 - this.halfmove)
    for (let i = this.hashStack.length - 3; i >= limit; i -= 2) {
      if (this.hashStack[i] === k && ++seen >= count - 1) return true
    }
    return false
  }

  insufficientMaterial() {
    const minors = []
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue
      const p = Math.abs(this.board[s])
      if (!p || p === KING) continue
      if (p === PAWN || p === ROOK || p === QUEEN) return false
      minors.push({ p, shade: ((s >> 4) + (s & 7)) & 1 })
    }
    if (minors.length <= 1) return true
    return minors.every(m => m.p === BISHOP && m.shade === minors[0].shade)
  }
}
