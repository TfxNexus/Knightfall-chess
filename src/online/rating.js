// Elo ratings for one finished online game. Pure, and only the server applies the result.
import { WHITE } from '../engine/constants.js'
import { replay } from './room.js'

export const START_RATING = 1200
const K = 32

// White's score (1, 0.5 or 0), or null while the game is on or after an abort.
export function whiteScore(room) {
  if (room.aborted) return null
  if (room.drawn) return 0.5
  if (room.resigned) return room.resigned === 'w' ? 0 : 1
  const game = replay(room.moves)
  if (room.flagged) game.timeout(room.flagged === 'w' ? WHITE : -WHITE)
  if (!game.result) return null
  return game.result.winner === 'w' ? 1 : game.result.winner === 'b' ? 0 : 0.5
}

// What White gains and Black loses.
export const eloDelta = (white, black, score) => Math.round(K * (score - 1 / (1 + 10 ** ((black - white) / 400))))
