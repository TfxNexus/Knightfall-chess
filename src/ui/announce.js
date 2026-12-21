// Plain-language descriptions of moves, for the screen reader live region.
import { F_KCASTLE, F_QCASTLE, F_PROMO, WHITE, squareName } from '../engine/constants.js'
import { PIECE_NAMES } from './pieceNames.js'
import { describeResult } from './format.js'

const TYPES = ['', 'p', 'n', 'b', 'r', 'q', 'k']
const name = piece => PIECE_NAMES[TYPES[Math.abs(piece)]]

export function describeMove(entry) {
  const who = entry.moverColor === WHITE ? 'White' : 'Black'
  const m = entry.move
  let text
  if (m.flags & F_KCASTLE) text = `${who} castles kingside`
  else if (m.flags & F_QCASTLE) text = `${who} castles queenside`
  else {
    text = `${who} ${name(m.piece)} ${squareName(m.from)} to ${squareName(m.to)}`
    if (m.captured) text += `, captures ${name(m.captured)}`
    if (m.flags & F_PROMO) text += `, promotes to ${PIECE_NAMES[TYPES[m.promo]]}`
  }
  if (entry.san.endsWith('#')) text += ', checkmate'
  else if (entry.san.endsWith('+')) text += ', check'
  return text + '.'
}

// What the live region should say for the position being shown. It is derived from the shown
// move, so playing, stepping through history and taking back all get announced.
export function announcementFor(game, shownPly) {
  if (shownPly === 0) return game.history.length ? 'Start position.' : ''
  const entry = game.history[shownPly - 1]
  let text = shownPly < game.history.length ? `Move ${shownPly} of ${game.history.length}. ` : ''
  text += describeMove(entry)
  if (shownPly === game.history.length && game.result) {
    const r = describeResult(game.result)
    text += ` Game over. ${r.title} ${r.detail}.`
  }
  return text
}
