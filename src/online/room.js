// Rules for one online game. Pure, so the server and the tests share it.
import { Game } from '../engine/game.js'
import { parseSquare } from '../engine/constants.js'
import { TIME_CONTROLS, tcById } from '../timeControls.js'

const PROMO = { n: 2, b: 3, r: 4, q: 5 }

// `since` is when the running clock started, or null while no clock runs. `left` is each side's
// time at that moment. Rooms saved before clocks existed have no `tc` and stay untimed.
export const newRoom = (tc = 'rapid-10') => ({ moves: [], seats: { w: null, b: null }, resigned: null, tc, left: null, since: null, flagged: null })

// How long a player must be gone before the other may claim the win.
export const CLAIM_MS = 30 * 1000

// How long each side has for its first move before the game is called off.
export const FIRST_MOVE_MS = 60 * 1000

// Starts the first-move countdown once both seats are taken.
export const arm = (room, now = Date.now()) =>
  (room.seats.w && room.seats.b && room.moves.length < 2 && !room.abortAt && !room.aborted && !room.resigned
    ? { ...room, abortAt: now + FIRST_MOVE_MS } : room)

const toMove = room => (room.moves.length % 2 ? 'b' : 'w')
const timeControl = room => (room.tc && tcById(room.tc).base ? tcById(room.tc) : null)
const timeLeft = room => room.left || { w: timeControl(room).base * 1000, b: timeControl(room).base * 1000 }

// When the side to move runs out of time, or null.
export function deadline(room) {
  const flag = room.since ? room.since + room.left[toMove(room)] : null
  if (!room.abortAt) return flag
  return flag ? Math.min(flag, room.abortAt) : room.abortAt
}

// The same room, unless the running clock has reached zero.
export function flagFall(room, now = Date.now()) {
  const due = deadline(room)
  if (!due || now < due) return room
  // a side that never moved aborts the game instead of losing it
  if (room.moves.length < 2) return { ...room, aborted: true, abortAt: null, since: null }
  const color = toMove(room)
  return { ...room, left: { ...room.left, [color]: 0 }, since: null, flagged: color }
}

// What the players are told: the time each side has left right now.
export function clockView(room, now = Date.now()) {
  if (!timeControl(room)) return { clock: null, running: null }
  const clock = { ...timeLeft(room) }
  const running = room.since ? toMove(room) : null
  if (running) clock[running] = Math.max(0, clock[running] - (now - room.since))
  return { clock, running }
}

export function replay(moves) {
  const game = new Game()
  for (const uci of moves) game.move(parseSquare(uci.slice(0, 2)), parseSquare(uci.slice(2, 4)), PROMO[uci[4]] || 0)
  return game
}

// A token that already has a seat gets it back; otherwise the first free one, or null when full.
export function takeSeat(room, token) {
  const color = ['w', 'b'].find(c => room.seats[c] === token) || ['w', 'b'].find(c => !room.seats[c])
  if (!color) return { room, color: null }
  return { room: { ...room, seats: { ...room.seats, [color]: token } }, color }
}

// Returns { room } with the change applied, or { error }.
export function act(room, color, msg, now = Date.now()) {
  if (msg.type === 'tc') {
    if (color !== 'w' || room.seats.b || room.moves.length) return { error: 'The time control is locked' }
    if (!TIME_CONTROLS.some(t => t.id === msg.id)) return { error: 'Bad message' }
    return { room: { ...room, tc: msg.id } }
  }
  const game = replay(room.moves)
  const over = !!(game.result || room.resigned || room.flagged || room.aborted || room.drawn)
  if (msg.type === 'rematch') {
    if (!over) return { error: 'The game is not over' }
    if (room.rated && !room.aborted && !room.recorded) return { error: 'Still saving the result, try again' }
    if (!room.rematch || room.rematch === color) return { room: { ...room, rematch: color } }
    // both agreed: a new game in the same room with the colours swapped
    const swap = o => o && { w: o.b, b: o.w }
    const next = { ...newRoom(room.tc), seats: swap(room.seats), players: swap(room.players), names: swap(room.names), rated: room.rated, round: (room.round || 0) + 1 }
    return { room: arm(next, now) }
  }
  if (over) return { error: 'The game is over' }
  if (!room.seats.w || !room.seats.b) return { error: 'Waiting for an opponent' }
  const fallen = flagFall(room, now)
  if (fallen !== room) return { room: fallen } // too late: whatever was sent does not count
  if (msg.type === 'draw') {
    if (room.moves.length < 2) return { error: 'Both sides need to move first' }
    if (!room.drawOffer || room.drawOffer === color) return { room: { ...room, drawOffer: color } }
    return { room: { ...room, drawn: true, drawOffer: null, left: clockView(room, now).clock, since: null } }
  }
  if (msg.type === 'claim') {
    const other = color === 'w' ? 'b' : 'w'
    // `away` is written by the server when a player's last connection closes, never by a message
    if (room.moves.length < 2 || !room.away?.[other] || now - room.away[other] < CLAIM_MS) return { error: 'You cannot claim the win yet' }
    return { room: { ...room, resigned: other, abandoned: true, left: clockView(room, now).clock, since: null } }
  }
  if (msg.type === 'resign' && room.moves.length < 2) return { room: { ...room, aborted: true, abortAt: null, since: null } }
  if (msg.type === 'resign') return { room: { ...room, resigned: color, left: clockView(room, now).clock, since: null } }
  if (msg.type !== 'move' || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(msg.uci)) return { error: 'Bad message' }
  if (color !== toMove(room)) return { error: 'Not your turn' }
  const next = replay([...room.moves, msg.uci])
  if (next.history.length !== room.moves.length + 1) return { error: 'Illegal move' }
  const moved = { ...room, moves: [...room.moves, next.history.at(-1).uci] }
  if (room.drawOffer && room.drawOffer !== color) moved.drawOffer = null // moving declines it
  moved.abortAt = moved.moves.length < 2 ? now + FIRST_MOVE_MS : null
  const tc = timeControl(room)
  if (!tc) return { room: moved }
  // White's first move is free; the clocks run from then on
  const left = clockView(room, now).clock
  if (room.since) left[color] += tc.inc * 1000
  return { room: { ...moved, left, since: next.result ? null : now } }
}
