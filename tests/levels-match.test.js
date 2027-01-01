// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { Position } from '../src/engine/position.js'
import { createSearcher } from '../src/engine/search.js'
import { LEVELS } from '../src/engine/levels.js'
import { START_FEN } from '../src/engine/constants.js'
import {
  eloFromScore, fitElo, formatReport, material, openingFor, pairScore, playGame, playPair, scaledLevels, scoreRange, seededRandom,
} from '../scripts/levels-match.js'

vi.mock('../src/engine/search.js', async original => {
  const real = await original()
  return { ...real, createSearcher: vi.fn(real.createSearcher) }
})

describe('helpers', () => {
  it('counts material in pawns from White\'s point of view', () => {
    expect(material(new Position(START_FEN))).toBe(0)
    expect(material(new Position('4k3/8/8/8/8/8/PPPP4/4K2Q w - - 0 1'))).toBe(13)
    expect(material(new Position('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'))).toBe(9)
  })

  it('makes repeatable random numbers', () => {
    const a = seededRandom(5), b = seededRandom(5), c = seededRandom(6)
    const xs = [a(), a(), a()]
    expect(xs).toEqual([b(), b(), b()])
    expect(xs).not.toEqual([c(), c(), c()])
    for (const x of xs) expect(x).toBeGreaterThanOrEqual(0), expect(x).toBeLessThan(1)
  })

  it('scales time limits but never to zero, and leaves everything else alone', () => {
    const s = scaledLevels(0.1)
    expect(s).toHaveLength(LEVELS.length)
    s.forEach((l, i) => {
      expect(l.timeMs).toBeGreaterThanOrEqual(5)
      expect(l.timeMs).toBeLessThanOrEqual(LEVELS[i].timeMs)
      expect(l.maxDepth).toBe(LEVELS[i].maxDepth)
      expect(l.noise).toBe(LEVELS[i].noise)
    })
    expect(scaledLevels(1).map(l => l.timeMs)).toEqual(LEVELS.map(l => l.timeMs))
  })

  it('gives openings that are legal and differ from each other', () => {
    const firstTen = Array.from({ length: 10 }, (_, i) => openingFor(i).join(' '))
    expect(new Set(firstTen).size).toBe(10)
    expect(openingFor(1000)).toHaveLength(4)
  })
})

describe('Elo maths', () => {
  it('maps scores to rating gaps', () => {
    expect(eloFromScore(0.5)).toBeCloseTo(0, 5)
    expect(eloFromScore(0.64)).toBeGreaterThan(0)
    expect(eloFromScore(0.36)).toBeCloseTo(-eloFromScore(0.64), 5)
    expect(Number.isFinite(eloFromScore(1))).toBe(true)
    expect(Number.isFinite(eloFromScore(0))).toBe(true)
  })

  it('gives a margin of error that shrinks with more games and survives a clean sweep', () => {
    const [low, high] = scoreRange({ games: 20, wins: 8, draws: 7, losses: 5 })
    expect(low).toBeLessThan(0.5) // the old Master v Strong result: 20 games could not separate them
    expect(high).toBeGreaterThan(0.57)
    const many = scoreRange({ games: 200, wins: 80, draws: 70, losses: 50 })
    expect(many[1] - many[0]).toBeLessThan((high - low) / 2)
    const sweep = scoreRange({ games: 24, wins: 24, draws: 0, losses: 0 })
    expect(sweep[0]).toBeGreaterThan(0.8)
    expect(sweep[0]).toBeLessThan(0.9)
    expect(sweep[1]).toBe(1)
  })

  it('recovers the order and rough gaps of a made-up ladder', () => {
    // a beats b 76% of the time (about 200 Elo), b beats c 76%, a beats c 96%
    const mk = (a, b, wins, draws, losses) => ({ a, b, games: wins + draws + losses, wins, draws, losses })
    const results = [mk(1, 2, 38, 0, 12), mk(2, 3, 38, 0, 12), mk(1, 3, 48, 0, 2)]
    const elo = fitElo(results, [1, 2, 3])
    expect(elo[1]).toBe(0)
    expect(elo[2]).toBeGreaterThan(120)
    expect(elo[2]).toBeLessThan(300)
    expect(elo[3]).toBeGreaterThan(elo[2] + 120)
  })

  it('formats a report with names, scores and no data markers', () => {
    const text = formatReport([{ a: 1, b: 2, games: 4, wins: 3, draws: 1, losses: 0, timeScale: 0.1 }])
    expect(text).toContain('Casual')
    expect(text).toContain('Beginner')
    expect(text).toContain('88%')
    expect(text).toContain('n/a') // Club, Strong and Master were not played
    expect(pairScore({ games: 4, wins: 3, draws: 1, losses: 0 })).toBe(0.875)
  })
})

describe('playing games', () => {
  const fast = scaledLevels(0.02)

  it('plays a short game between two levels and scores it', () => {
    const r = playGame({ levelWhite: 3, levelBlack: 1, opening: openingFor(0), maxPlies: 24, levels: fast })
    expect([0, 0.5, 1]).toContain(r.score)
    expect(r.plies).toBeGreaterThan(4)
    expect(r.plies).toBeLessThanOrEqual(24)
  })

  it('gives each side its own search memory, as in the app', () => {
    // with one shared memory the weaker side reuses the stronger side's deeper analysis
    createSearcher.mockClear()
    playGame({ levelWhite: 1, levelBlack: 2, maxPlies: 2, levels: fast })
    expect(createSearcher).toHaveBeenCalledTimes(2)
  })

  it('rejects an illegal opening', () => {
    expect(() => playGame({ levelWhite: 1, levelBlack: 1, opening: ['e5'], levels: fast })).toThrow(/Illegal opening/)
  })

  it('swaps colours and adds up the results', () => {
    const r = playPair(1, 3, 4, { levels: fast, maxPlies: 20 })
    expect(r.games).toBe(4)
    expect(r.wins + r.draws + r.losses).toBe(4)
    expect(r.a).toBe(1)
    expect(r.b).toBe(3)
  })

  it('ends a game early when one side is hopelessly ahead', () => {
    // White has an extra queen and rook against a bare king, so the game is adjudicated quickly.
    // (playGame always starts from the normal position, so use a long game between very different levels.)
    const r = playGame({ levelWhite: 4, levelBlack: 1, opening: openingFor(2), maxPlies: 200, levels: scaledLevels(0.03) })
    expect(r.plies).toBeLessThan(200)
  }, 60000)
})

describe('the saved measurements', () => {
  const data = JSON.parse(readFileSync('docs/level-strength.json', 'utf8'))
  const find = (a, b) => data.results.find(r => r.a === a && r.b === b)

  it('has every pairing of the five levels', () => {
    for (let a = 1; a <= 5; a++) for (let b = a + 1; b <= 5; b++) expect(find(a, b), `${a} v ${b}`).toBeTruthy()
  })

  it('separates neighbouring levels with 200 games each, beyond the margin of error', () => {
    for (let a = 1; a < 5; a++) {
      const r = find(a, a + 1)
      expect(r.games, `${a} v ${a + 1}`).toBeGreaterThanOrEqual(200)
      expect(scoreRange(r)[0], `${a} v ${a + 1}`).toBeGreaterThan(0.5)
    }
    expect(pairScore(find(4, 5))).toBeGreaterThanOrEqual(0.65)
  })

  it('has no step so steep that the lower level scores under 1%', () => {
    for (let a = 1; a < 5; a++) expect(pairScore(find(a, a + 1)), `${a} v ${a + 1}`).toBeLessThanOrEqual(0.99)
  })

  it('shows every level beating every weaker level, so the names mean something', () => {
    for (const r of data.results) {
      expect(r.wins + r.draws + r.losses, `${r.a} v ${r.b}`).toBe(r.games)
      expect(pairScore(r), `level ${r.b} vs level ${r.a}`).toBeGreaterThan(0.5)
    }
  })

  it('orders the fitted ratings to match the level numbers', () => {
    const elo = fitElo(data.results)
    for (let i = 1; i < 5; i++) expect(elo[i + 1]).toBeGreaterThan(elo[i])
  })
})
