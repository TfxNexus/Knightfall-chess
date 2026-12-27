import { describe, it, expect } from 'vitest'
import { bestPeak, poolsOf, ratingHistory, summarise, tierFor } from '../src/online/profileStats.js'

const g = (score, delta) => ({ score, delta, rated: true })

describe('profile numbers', () => {
  it('works the rating history back from today and counts streaks', () => {
    const games = [g(1, 16), g(1, 16), g(0, -16)]
    expect(ratingHistory(1216, games)).toEqual([1200, 1184, 1200, 1216])
    expect(summarise(1216, games)).toMatchObject({ peak: 1216, current: 2, best: 2 })
    expect(tierFor(1200)).toMatchObject({ name: 'Knight', next: 'Bishop', toNext: 100 })
  })

  it('works out one pool\'s history, counting games from before pools in every pool', () => {
    const games = [{ rated: true, delta: 10, pool: 'blitz' }, { rated: true, delta: -20, pool: 'rapid' }, { rated: true, delta: 15 }]
    expect(ratingHistory(1225, games, 'blitz')).toEqual([1200, 1215, 1225])
    expect(ratingHistory(1195, games, 'rapid')).toEqual([1200, 1215, 1195])
    const ratings = { bullet: { rating: 1215, games: 16 }, blitz: { rating: 1225, games: 17 }, rapid: { rating: 1195, games: 17 } }
    expect(bestPeak(ratings, games)).toBe(1225)
    expect(summarise(1195, games, 'rapid').peak).toBe(1215)
    expect(poolsOf({ rating: 1300 }).bullet).toMatchObject({ rating: 1300 })
  })
})
