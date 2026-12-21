// Pure helpers for the board editor: a position as 64 squares plus whose turn it is and the
// castling rights the person wants, converted to and from FEN and checked for sanity.
// Squares are listed from a8 (index 0) to h1 (index 63), the same order a FEN is written in.
import { Position } from './position.js'

export const START_PLACEMENT = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
const PIECES = 'PNBRQKpnbrqk'

export const emptySquares = () => Array(64).fill(null)

// Reads the board, side to move and castling rights out of a FEN (the move counters are ignored).
export function squaresFromFen(fen) {
  const [placement, turn = 'w', castling = '-'] = fen.trim().split(/\s+/)
  const squares = emptySquares()
  let i = 0
  for (const ch of placement) {
    if (ch === '/') continue
    if (/[1-8]/.test(ch)) i += Number(ch)
    else if (PIECES.includes(ch) && i < 64) squares[i++] = ch
    else throw new Error('Bad FEN board')
  }
  if (i !== 64) throw new Error('Bad FEN board')
  return { squares, turn: turn === 'b' ? 'b' : 'w', castling: castling === '-' ? '' : castling.replace(/[^KQkq]/g, '') }
}

export function placementOf(squares) {
  const rows = []
  for (let r = 0; r < 8; r++) {
    let row = ''
    let empty = 0
    for (let f = 0; f < 8; f++) {
      const p = squares[r * 8 + f]
      if (!p) { empty++; continue }
      if (empty) { row += empty; empty = 0 }
      row += p
    }
    rows.push(row + (empty || ''))
  }
  return rows.join('/')
}

// Which castling rights the pieces allow: the king and the matching rook must be on their home squares.
export function allowedCastling(squares) {
  return {
    K: squares[60] === 'K' && squares[63] === 'R',
    Q: squares[60] === 'K' && squares[56] === 'R',
    k: squares[4] === 'k' && squares[7] === 'r',
    q: squares[4] === 'k' && squares[0] === 'r',
  }
}

// The wanted rights that the pieces actually allow, in the standard order.
export function normalizeCastling(squares, wanted) {
  const ok = allowedCastling(squares)
  return [...'KQkq'].filter(c => ok[c] && wanted.includes(c)).join('')
}

export function fenFromEditor({ squares, turn, castling }) {
  return `${placementOf(squares)} ${turn} ${normalizeCastling(squares, castling) || '-'} - 0 1`
}

const squareIndexName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3))

// { ok: true, fen } for a position the game can use, or { ok: false, message } saying what is wrong.
export function validateSetup({ squares, turn, castling }) {
  const count = letter => squares.filter(p => p === letter).length
  if (count('K') !== 1 || count('k') !== 1) return { ok: false, message: 'Each side needs exactly one king' }
  for (let i = 0; i < 64; i++) {
    if ((i < 8 || i >= 56) && (squares[i] === 'P' || squares[i] === 'p')) {
      return { ok: false, message: `A pawn cannot stand on ${squareIndexName(i)}, the first or last rank` }
    }
  }
  if (count('P') > 8 || count('p') > 8) return { ok: false, message: 'A side cannot have more than 8 pawns' }
  const white = squares.filter(p => p && p === p.toUpperCase()).length
  const black = squares.filter(p => p && p === p.toLowerCase()).length
  if (white > 16 || black > 16) return { ok: false, message: 'A side cannot have more than 16 pieces' }
  const wk = squares.indexOf('K'), bk = squares.indexOf('k')
  if (Math.max(Math.abs((wk & 7) - (bk & 7)), Math.abs((wk >> 3) - (bk >> 3))) <= 1) {
    return { ok: false, message: 'The kings cannot touch' }
  }
  const fen = fenFromEditor({ squares, turn, castling })
  try {
    new Position(fen)
  } catch (e) {
    if (/check/i.test(e.message)) {
      return { ok: false, message: `${turn === 'w' ? 'Black' : 'White'} is in check but it is not their move. Change whose move it is, or move the checking piece` }
    }
    return { ok: false, message: e.message }
  }
  return { ok: true, fen }
}
