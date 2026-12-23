import { describe, it, expect } from 'vitest'
import { ratingHistory, summarise, tierFor } from '../src/online/profileStats.js'

const g = (score, delta) => ({ score, delta, rated: true })

describe('profile numbers', () => {
  it('works the rating history back from today and counts streaks', () => {
    const games = [g(1, 16), g(1, 16), g(0, -16)]
    expect(ratingHistory(1216, games)).toEqual([1200, 1184, 1200, 1216])
    expect(summarise(1216, games)).toMatchObject({ peak: 1216, current: 2, best: 2 })
    expect(tierFor(1200)).toMatchObject({ name: 'Knight', next: 'Bishop', toNext: 100 })
  })
})
