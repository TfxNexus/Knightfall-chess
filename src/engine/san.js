import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, F_KCASTLE, F_QCASTLE, F_PROMO, squareName, FILES } from './constants.js'

const LETTER = { [KNIGHT]: 'N', [BISHOP]: 'B', [ROOK]: 'R', [QUEEN]: 'Q', [KING]: 'K' }
const PROMO_CHAR = { [KNIGHT]: 'n', [BISHOP]: 'b', [ROOK]: 'r', [QUEEN]: 'q' }

export function moveToUci(m) {
  return squareName(m.from) + squareName(m.to) + (m.promo ? PROMO_CHAR[m.promo] : '')
}

// Standard Algebraic Notation for a legal move in the current position.
export function moveToSan(pos, m, legal = pos.legalMoves()) {
  let san
  if (m.flags & F_KCASTLE) san = 'O-O'
  else if (m.flags & F_QCASTLE) san = 'O-O-O'
  else {
    const type = Math.abs(m.piece)
    const capture = m.captured !== 0
    if (type === PAWN) {
      san = capture ? FILES[m.from & 7] + 'x' + squareName(m.to) : squareName(m.to)
      if (m.flags & F_PROMO) san += '=' + LETTER[m.promo]
    } else {
      const rivals = legal.filter(o => o.from !== m.from && o.piece === m.piece && o.to === m.to)
      let dis = ''
      if (rivals.length) {
        const sameFile = rivals.some(o => (o.from & 7) === (m.from & 7))
        const sameRank = rivals.some(o => (o.from >> 4) === (m.from >> 4))
        if (!sameFile) dis = FILES[m.from & 7]
        else if (!sameRank) dis = String((m.from >> 4) + 1)
        else dis = squareName(m.from)
      }
      san = LETTER[type] + dis + (capture ? 'x' : '') + squareName(m.to)
    }
  }
  pos.makeMove(m)
  if (pos.inCheck()) san += pos.legalMoves().length === 0 ? '#' : '+'
  pos.undoMove()
  return san
}

const clean = s => s.replace(/[+#!?]/g, '').replace(/0/g, 'O')

// Find the legal move matching a SAN string, or null.
export function sanToMove(pos, san) {
  const target = clean(san)
  const legal = pos.legalMoves()
  for (const m of legal) {
    if (clean(moveToSan(pos, m, legal)) === target) return m
  }
  return null
}
