import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { START_FEN } from '../src/engine/constants.js'
import { createSearcher } from '../src/engine/search.js'
import { handleRequest } from '../src/engine/request.js'
import { CLASSES, classify, moveAccuracy, reviewFromEvals, runReview, winPercent } from '../src/engine/review.js'
import { reviewNote } from '../src/ui/reviewText.js'

describe('winning chances', () => {
  it('is 50 percent when level and saturates for big leads', () => {
    expect(winPercent(0)).toBeCloseTo(50, 5)
    expect(winPercent(200)).toBeGreaterThan(winPercent(100))
    expect(winPercent(-300) + winPercent(300)).toBeCloseTo(100, 5)
    expect(winPercent(30000)).toBeCloseTo(winPercent(1500), 5) // mate scores are capped
    expect(winPercent(30000)).toBeLessThan(100)
  })

  it('makes the same pawn count for more when the game is even', () => {
    expect(winPercent(100) - winPercent(0)).toBeGreaterThan(winPercent(900) - winPercent(800))
  })
})

describe('accuracy and classification', () => {
  it('gives full marks for no loss and falls as the loss grows', () => {
    expect(moveAccuracy(0)).toBeGreaterThan(99)
    expect(moveAccuracy(10)).toBeGreaterThan(moveAccuracy(30))
    expect(moveAccuracy(100)).toBeGreaterThanOrEqual(0)
    expect(moveAccuracy(100)).toBeLessThan(5)
  })

  it('judges by lost winning chances, and always calls the engine move best', () => {
    expect(classify(0, true)).toBe('best')
    expect(classify(30, true)).toBe('best')
    expect(classify(1, false)).toBe('best')
    expect(classify(4, false)).toBe('good')
    expect(classify(8, false)).toBe('inaccuracy')
    expect(classify(15, false)).toBe('mistake')
    expect(classify(40, false)).toBe('blunder')
    for (const c of ['best', 'good', 'inaccuracy', 'mistake', 'blunder']) expect(CLASSES).toContain(c)
  })
})

describe('reviewFromEvals', () => {
  // 1. e4 e5 2. Nf3 Nc6 with made-up scores: Black's 2...Nc6 throws away the game
  const g = Game.fromMoves(START_FEN, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])
  const evals = [20, 25, 20, 30, 900]
  const bests = ['e2e4', 'e7e5', 'g1f3', 'g8f6', null]

  it('scores each move from the point of view of the player who made it', () => {
    const r = reviewFromEvals({ startFen: START_FEN, evals, bests, history: g.history })
    expect(r.moves.map(m => m.cls)).toEqual(['best', 'best', 'best', 'blunder'])
    expect(r.moves[3].color).toBe('b')
    expect(r.moves[3].bestUci).toBe('g8f6')
    expect(r.moves[3].bestSan).toBe('Nf6')
    expect(r.moves[0].bestSan).toBeNull()
  })

  it('averages accuracy per side and counts the classes', () => {
    const r = reviewFromEvals({ startFen: START_FEN, evals, bests, history: g.history })
    expect(r.accuracy.w).toBeGreaterThan(99)
    expect(r.accuracy.b).toBeLessThan(r.accuracy.w)
    expect(r.counts.w.best).toBe(2)
    expect(r.counts.b).toMatchObject({ best: 1, blunder: 1 })
  })

  it('has no accuracy for a side that has not moved', () => {
    const one = Game.fromMoves(START_FEN, ['e2e4'])
    const r = reviewFromEvals({ startFen: START_FEN, evals: [20, 25], bests: ['e2e4', null], history: one.history })
    expect(r.accuracy.b).toBeNull()
  })

  it('does not punish a good move that the engine happened to rank second', () => {
    const r = reviewFromEvals({ startFen: START_FEN, evals: [30, 28, 30, 30, 30], bests: ['d2d4', 'e7e5', 'g1f3', 'b8c6', null], history: g.history })
    expect(r.moves[0].cls).toBe('best') // lost only 2 centipawns of value
    expect(r.moves[0].bestSan).toBe('d4')
  })

  it('writes a note about the move on the board', () => {
    const r = reviewFromEvals({ startFen: START_FEN, evals, bests, history: g.history })
    expect(reviewNote(r, 4)).toBe('Nc6 is a blunder. Best was Nf6.')
    expect(reviewNote(r, 1)).toBe('e4 is the best move.')
    expect(reviewNote(r, 0)).toBe('')
  })
})

describe('runReview', () => {
  const moves = ['e2e4', 'e7e5', 'g1f3']
  const fake = table => async so_far => table[so_far.length]

  it('analyses every position and reports progress', async () => {
    const seen = []
    const r = await runReview({
      startFen: START_FEN, moves,
      analyse: fake([
        { move: { from: 0x14, to: 0x34 }, score: 20 }, { move: null, score: 20 }, { move: null, score: 20 }, { move: null, score: 20 },
      ]),
      onProgress: (done, total) => seen.push([done, total]),
    })
    expect(r.moves).toHaveLength(3)
    expect(r.evals).toEqual([20, 20, 20, 20])
    expect(seen).toEqual([[1, 4], [2, 4], [3, 4], [4, 4]])
  })

  it('stops quietly when cancelled', async () => {
    let calls = 0
    const r = await runReview({
      startFen: START_FEN, moves,
      analyse: async () => { calls++; return { move: null, score: 0 } },
      isCancelled: () => calls >= 2,
    })
    expect(r).toBeNull()
    expect(calls).toBe(2)
  })
})

describe('reviewing with the real engine', () => {
  it("spots the blunder in a fool's mate", async () => {
    const searcher = createSearcher()
    const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
    const r = await runReview({
      startFen: START_FEN, moves,
      analyse: async so_far => handleRequest(searcher, { type: 'analyse', startFen: START_FEN, moves: so_far, depth: 4, timeMs: 400 }),
    })
    expect(r.moves[2].san).toBe('g4')
    expect(r.moves[2].cls).toBe('blunder')
    expect(r.moves[2].bestSan).toBeTruthy()
    expect(r.moves[3].cls).toBe('best') // Qh4# is the only thing to play
    expect(r.evals[4]).toBeLessThan(-20000) // White is checkmated
    expect(r.accuracy.w).toBeLessThan(r.accuracy.b)
  }, 20000)
})
