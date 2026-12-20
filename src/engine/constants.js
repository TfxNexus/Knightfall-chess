// Piece encoding: type * color. White is positive, black is negative.
export const WHITE = 1
export const BLACK = -1
export const EMPTY = 0
export const PAWN = 1
export const KNIGHT = 2
export const BISHOP = 3
export const ROOK = 4
export const QUEEN = 5
export const KING = 6

// Board uses the 0x88 layout: square = rank * 16 + file, rank 0 is White's back rank.
export const sqFile = sq => sq & 7
export const sqRank = sq => sq >> 4
export const onBoard = sq => (sq & 0x88) === 0
export const sq = (file, rank) => rank * 16 + file

export const FILES = 'abcdefgh'
export const squareName = s => FILES[s & 7] + ((s >> 4) + 1)
export const parseSquare = name => {
  if (!/^[a-h][1-8]$/.test(name)) return -1
  return (name.charCodeAt(1) - 49) * 16 + (name.charCodeAt(0) - 97)
}

// Move flags
export const F_CAPTURE = 1
export const F_EP = 2
export const F_KCASTLE = 4
export const F_QCASTLE = 8
export const F_DOUBLE = 16
export const F_PROMO = 32

// Castling rights bits
export const C_WK = 1
export const C_WQ = 2
export const C_BK = 4
export const C_BQ = 8

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const PIECE_CHARS = { [PAWN]: 'p', [KNIGHT]: 'n', [BISHOP]: 'b', [ROOK]: 'r', [QUEEN]: 'q', [KING]: 'k' }
export const CHAR_PIECES = { p: PAWN, n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN, k: KING }
