import { describe, it, expect } from 'vitest'
import { judge, mistakeDrills, openingDrills, positionAt } from '../src/training.js'
import { uciToMove } from '../src/puzzles/puzzles.js'

describe('training', () => {
  it('builds every opening line and accepts only the book move', () => {
    const drills = openingDrills()
    for (const d of drills) expect(positionAt(d, d.solution.length).history).toHaveLength(d.solution.length)
    const game = positionAt(drills[0], 0)
    expect(judge(drills[0], game, 0, uciToMove(game.pos, drills[0].solution[0]))).toBe('correct')
    expect(judge(drills[0], game, 0, uciToMove(game.pos, 'a2a3'))).toBe('wrong')
  })

  it('keeps only your own, readable mistakes', () => {
    const fen = positionAt(openingDrills()[0], 0).fen
    const mine = { fen, uci: 'e2e4', san: 'a3', side: 'w' }
    const archive = [{ id: 'g', white: 'You', black: 'Opponent', mistakes: [mine, { ...mine, side: 'b' }, { fen: 'junk', uci: 'x', side: 'w' }] }]
    expect(mistakeDrills(archive)).toHaveLength(1)
  })
})
