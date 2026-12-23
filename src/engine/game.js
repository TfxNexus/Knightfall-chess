import { WHITE, BLACK, PAWN, ROOK, QUEEN, KNIGHT, BISHOP, START_FEN } from './constants.js'
import { Position } from './position.js'
import { moveToSan, moveToUci, sanToMove } from './san.js'

export const PIECE_VALUES = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0 }

// A full game: move history, SAN, result detection, PGN import/export.
export class Game {
  constructor(fen = START_FEN) {
    this.startFen = fen
    this.pos = new Position(fen)
    this.history = [] // { move, san, uci, fen }
    this.result = null // { winner: 'w' | 'b' | null, reason }
    this.updateResult()
  }

  get turn() { return this.pos.turn }
  get fen() { return this.pos.fen() }
  get inCheck() { return this.pos.inCheck() }
  legalMoves() { return this.result ? [] : this.pos.legalMoves() }

  movesFrom(sq) { return this.legalMoves().filter(m => m.from === sq) }

  // Try to play a move by squares. Returns the history entry or null if illegal.
  move(from, to, promo = 0) {
    if (this.result) return null
    const m = this.pos.findMove(from, to, promo)
    if (!m) return null
    return this.play(m)
  }

  play(m) {
    const san = moveToSan(this.pos, m)
    this.pos.makeMove(m)
    const entry = { move: m, san, uci: moveToUci(m), fen: this.pos.fen(), moverColor: -this.pos.turn }
    this.history.push(entry)
    this.updateResult()
    return entry
  }

  playSan(san) {
    const m = sanToMove(this.pos, san)
    return m ? this.play(m) : null
  }

  undo() {
    if (!this.history.length) return null
    // rebuild from scratch so any result flag is cleared safely
    const popped = this.history.pop()
    this.pos.undoMove()
    this.result = null
    this.updateResult()
    return popped
  }

  updateResult() {
    if (this.result && ['resignation', 'timeout', 'agreement'].includes(this.result.reason)) return
    const pos = this.pos
    this.result = null
    if (pos.legalMoves().length === 0) {
      this.result = pos.inCheck()
        ? { winner: pos.turn === WHITE ? 'b' : 'w', reason: 'checkmate' }
        : { winner: null, reason: 'stalemate' }
    } else if (pos.insufficientMaterial()) {
      this.result = { winner: null, reason: 'insufficient material' }
    } else if (pos.isRepetition(3)) {
      this.result = { winner: null, reason: 'threefold repetition' }
    } else if (pos.halfmove >= 100) {
      this.result = { winner: null, reason: 'fifty-move rule' }
    }
  }

  resign(color) { this.result = { winner: color === WHITE ? 'b' : 'w', reason: 'resignation' } }
  agreeDraw() { this.result = { winner: null, reason: 'agreement' } }

  // `color` ran out of time.
  timeout(color) {
    const opponent = -color
    this.result = this.hasMatingMaterial(opponent)
      ? { winner: opponent === WHITE ? 'w' : 'b', reason: 'timeout' }
      : { winner: null, reason: 'timeout vs insufficient material' }
  }

  hasMatingMaterial(color) {
    let minors = 0
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue
      const p = this.pos.board[s]
      if (!p || p * color < 0) continue
      const t = Math.abs(p)
      if (t === PAWN || t === ROOK || t === QUEEN) return true
      if (t === KNIGHT || t === BISHOP) minors++
    }
    return minors >= 2
  }

  // Pieces each side has captured, plus material balance (positive = White ahead).
  material() {
    const captured = { w: [], b: [] } // pieces captured BY that colour
    for (const h of this.history) {
      if (h.move.captured) captured[h.moverColor === WHITE ? 'w' : 'b'].push(Math.abs(h.move.captured))
    }
    for (const side of ['w', 'b']) captured[side].sort((a, b) => b - a)
    let balance = 0
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue
      const p = this.pos.board[s]
      if (p && Math.abs(p) !== 6) balance += Math.sign(p) * PIECE_VALUES[Math.abs(p)]
    }
    return { captured, balance }
  }

  pgn(headers = {}) {
    const tags = {
      Event: 'Casual Game', Site: 'Local', Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      Round: '-', White: 'White', Black: 'Black', Result: this.resultToken(), ...headers,
    }
    if (this.startFen !== START_FEN) { tags.SetUp = '1'; tags.FEN = this.startFen }
    let out = Object.entries(tags).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n'
    const first = new Position(this.startFen)
    let n = first.fullmove
    let black = first.turn === BLACK
    const tokens = []
    this.history.forEach((h, i) => {
      if (!black) tokens.push(`${n}.`)
      else if (i === 0) tokens.push(`${n}...`)
      tokens.push(h.san)
      if (black) n++
      black = !black
    })
    tokens.push(tags.Result)
    return out + tokens.join(' ')
  }

  resultToken() {
    if (!this.result) return '*'
    return this.result.winner === 'w' ? '1-0' : this.result.winner === 'b' ? '0-1' : '1/2-1/2'
  }

  static fromPgn(text) {
    const headers = {}
    for (const m of text.matchAll(/\[(\w+)\s+"([^"]*)"\]/g)) headers[m[1]] = m[2]
    let body = text.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/\$\d+/g, ' ')
    // variations can sit inside variations, so peel them from the inside out
    for (let last = ''; last !== body;) { last = body; body = body.replace(/\([^()]*\)/g, ' ') }
    const game = new Game(headers.FEN || START_FEN)
    for (const raw of body.split(/\s+/)) {
      const tok = raw.replace(/^\d+\.(\.\.)?/, '')
      if (!tok || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) continue
      if (!game.playSan(tok)) throw new Error(`Illegal or unreadable move: ${raw}`)
    }
    game.headers = headers
    return game
  }

  static fromMoves(startFen, uciMoves) {
    const g = new Game(startFen)
    for (const u of uciMoves) {
      const m = g.pos.legalMoves().find(x => moveToUci(x) === u)
      if (!m) throw new Error(`Illegal move ${u}`)
      g.play(m)
    }
    return g
  }
}
