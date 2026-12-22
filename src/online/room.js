// Rules for one online game. Pure, so the server and the tests share it.
import { Game } from '../engine/game.js'
import { parseSquare } from '../engine/constants.js'

const PROMO = { n: 2, b: 3, r: 4, q: 5 }

export const newRoom = () => ({ moves: [], seats: { w: null, b: null }, resigned: null })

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
export function act(room, color, msg) {
  const game = replay(room.moves)
  if (game.result || room.resigned) return { error: 'The game is over' }
  if (!room.seats.w || !room.seats.b) return { error: 'Waiting for an opponent' }
  if (msg.type === 'resign') return { room: { ...room, resigned: color } }
  if (msg.type !== 'move' || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(msg.uci)) return { error: 'Bad message' }
  if (color !== (room.moves.length % 2 ? 'b' : 'w')) return { error: 'Not your turn' }
  const next = replay([...room.moves, msg.uci])
  if (next.history.length !== room.moves.length + 1) return { error: 'Illegal move' }
  return { room: { ...room, moves: [...room.moves, next.history.at(-1).uci] } }
}
