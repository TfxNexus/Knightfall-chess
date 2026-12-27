// Numbers for the profile page. Pure. `games` is newest first, as the server sends it.
import { NEW_GAMES, POOLS } from './rating.js'

export const TIERS = [['Pawn', 0, 'p'], ['Knight', 1100, 'n'], ['Bishop', 1300, 'b'], ['Rook', 1500, 'r'], ['Queen', 1700, 'q'], ['King', 1900, 'k']]

export function tierFor(rating) {
  const i = TIERS.findLastIndex(t => rating >= t[1])
  const [name, floor, piece] = TIERS[Math.max(0, i)]
  const next = TIERS[i + 1]
  return { name, piece, next: next?.[0] || null, toNext: next ? next[1] - rating : 0, progress: next ? Math.max(0, (rating - floor) / (next[1] - floor)) : 1 }
}

// The games behind one pool's rating. Games from before pools have no pool and belong to every
// pool, because each pool started from the rating they built.
export const inPool = (games, pool) => (pool ? games.filter(g => !g.pool || g.pool === pool) : games)

// The rating after each rated game, oldest first, worked back from today's rating.
export function ratingHistory(rating, games, pool) {
  const out = [rating]
  for (const g of inPool(games, pool)) if (g.rated) out.unshift(out[0] - g.delta)
  return out
}

// Every pool's rating and game count. A server from before pools sends one rating.
export const poolsOf = profile => profile.ratings || Object.fromEntries(POOLS.map(p => [p, { rating: profile.rating, games: NEW_GAMES }]))

// The highest rating reached in any pool.
export const bestPeak = (ratings, games) => Math.max(...POOLS.map(p => Math.max(...ratingHistory(ratings[p].rating, games, p))))

const tally = list => ({ n: list.length, w: list.filter(g => g.score === 1).length, d: list.filter(g => g.score === 0.5).length, l: list.filter(g => g.score === 0).length })

export function summarise(rating, games, pool) {
  let best = 0, run = 0
  for (const g of games) { run = g.score === 1 ? run + 1 : 0; best = Math.max(best, run) }
  const current = games.findIndex(g => g.score !== 1)
  const rivals = {}
  for (const g of games) if (g.opponentId) (rivals[g.opponentId] ||= []).push(g)
  const history = ratingHistory(rating, games, pool)
  return {
    history, peak: Math.max(...history), best, current: current < 0 ? games.length : current,
    colors: ['w', 'b'].map(c => ({ color: c, ...tally(games.filter(g => g.color === c)) })),
    reasons: Object.entries(games.reduce((m, g) => (g.reason ? { ...m, [g.reason]: (m[g.reason] || 0) + 1 } : m), {})).sort((a, b) => b[1] - a[1]),
    rivals: Object.entries(rivals).map(([id, list]) => ({ id, name: list[0].opponent, ...tally(list) })).sort((a, b) => b.n - a.n).slice(0, 3),
  }
}

export function achievements(profile, s) {
  const { w, l, d } = profile.totals
  return [
    ['First blood', 'Win a game', 'flag', w, 1],
    ['On fire', 'Win 3 in a row', 'flame', s.best, 3],
    ['Regular', 'Play 25 games', 'clock', w + l + d, 25],
    ['Conqueror', 'Win 50 games', 'trophy', w, 50],
    ['Climber', 'Reach 1400', 'chart', s.peak, 1400],
    ['Royalty', 'Reach 1700', 'crown', s.peak, 1700],
  ].map(([name, goal, icon, value, target]) => ({ name, goal, icon, value: Math.min(value, target), target, done: value >= target }))
}
