// Elo ratings for one finished online game. Pure, and only the server applies the result.
import { WHITE } from '../engine/constants.js'
import { tcById } from '../timeControls.js'
import { replay } from './room.js'

export const START_RATING = 1200
const K = 32
// A player's first rated games in a pool move faster, so a new rating finds its level sooner.
export const NEW_K = 48
export const NEW_GAMES = 15

// Each speed has its own rating. Untimed games are never rated.
export const POOLS = ['bullet', 'blitz', 'rapid']
export const DEFAULT_POOL = 'blitz'
export const POOL_NAMES = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid' }
export const poolOf = tc => {
  const group = tc ? tcById(tc).group.toLowerCase() : null
  return POOLS.includes(group) ? group : null
}

export const kFor = games => (games < NEW_GAMES ? NEW_K : K)
export const provisional = games => games < NEW_GAMES
const expected = (me, them) => 1 / (1 + 10 ** ((them - me) / 400))

// What one player gains (or loses, when negative), using their own K.
export const ratingChange = (me, them, score, games) => Math.round(kFor(games) * (score - expected(me, them)))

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

// What White gains and Black loses at the standard K.
export const eloDelta = (white, black, score) => Math.round(K * (score - expected(white, black)))

// Players rated before pools existed had one rating. Every pool starts from it, with the same
// game count, so nobody restarts as a new player and each pool's history joins the old one.
export function migrateRatings(stored, legacy, ratedGames) {
  const old = typeof legacy === 'number' ? { rating: legacy, games: ratedGames } : { rating: START_RATING, games: 0 }
  return Object.fromEntries(POOLS.map(p => [p, stored?.[p] || old]))
}

// The pool shown when only one rating fits: the one played most, Blitz first on a tie.
export function mainPool(ratings) {
  const order = [DEFAULT_POOL, ...POOLS.filter(p => p !== DEFAULT_POOL)]
  return order.reduce((best, p) => ((ratings?.[p]?.games || 0) > (ratings?.[best]?.games || 0) ? p : best), DEFAULT_POOL)
}

// A rating as shown: a question mark while it is still provisional.
export const showRating = (rating, games) => `${rating}${provisional(games) ? '?' : ''}`
