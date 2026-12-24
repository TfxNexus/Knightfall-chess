import { describe, it, expect } from 'vitest'
import { accuracyTrend, attachAccuracy } from '../src/progress.js'
import { Game } from '../src/engine/game.js'

describe('accuracy trend', () => {
  it('stores a review on the matching saved game and reads your side, oldest first', () => {
    const game = Game.fromPgn('1. e4 e5')
    const key = `${game.startFen}|e2e4 e7e5`
    const archive = [
      { white: 'Opponent', black: 'You', plies: 2, pgn: '1. e4 e5' },
      { white: 'You', black: 'Opponent', plies: 2, pgn: '1. d4 d5', accuracy: { w: 70 } },
      { white: 'You', black: 'Opponent', plies: 2, pgn: '1. c4 c5', accuracy: { w: 'bad' } },
    ]
    const next = attachAccuracy(archive, key, { w: 90, b: 81.6 })
    expect(accuracyTrend(next)).toEqual([70, 82])
    expect(attachAccuracy(archive, `${game.startFen}|a2a3 a7a6`, {})).toBe(archive)
  })
})
