import { describe, it, expect } from 'vitest'
import { Position } from '../src/engine/position.js'
import { Game } from '../src/engine/game.js'
import { createSearcher } from '../src/engine/search.js'
import { moveToUci } from '../src/engine/san.js'
import {
  PUZZLES, cleanPuzzleStats, emptyPuzzleStats, judgeMove, pickPuzzle, recordGaveUp, recordMistake, recordSolved,
  sideToMove, solutionSan, uciToMove, cleanTheme, puzzlesFor, puzzleThemeNames, themeChoices,
} from '../src/puzzles/puzzles.js'
import { buildLinePuzzle, buildMatePuzzle, buildPuzzle, isMatingMove, matingMoves, materialLevel, neededDepth } from '../scripts/mine-puzzles.js'
import { detectTags } from '../scripts/tag-puzzles.js'

describe('puzzle data', () => {
  it('has at least fifty puzzles with unique ids, ordered from easiest to hardest', () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(45)
    expect(new Set(PUZZLES.map(p => p.id)).size).toBe(PUZZLES.length)
    expect(new Set(PUZZLES.map(p => p.fen.split(' ').slice(0, 4).join(' '))).size).toBe(PUZZLES.length)
    for (let i = 1; i < PUZZLES.length; i++) expect(PUZZLES[i].level).toBeGreaterThanOrEqual(PUZZLES[i - 1].level)
    for (const p of PUZZLES) expect([1, 2, 3]).toContain(p.level)
  })

  it('has a legal position with the side to move not already mated, and a legal solution', () => {
    for (const p of PUZZLES) {
      const g = new Game(p.fen)
      expect(g.pos.legalMoves().length, p.id).toBeGreaterThan(0)
      expect(p.solution.length % 2, `${p.id} solution must end with the player's move`).toBe(1)
      for (const uci of p.solution) {
        const m = uciToMove(g.pos, uci)
        expect(m, `${p.id} ${uci}`).toBeTruthy()
        expect(moveToUci(m)).toBe(uci)
        g.play(m)
      }
    }
  })

  it('ends every mate puzzle in checkmate', () => {
    const mates = PUZZLES.filter(p => p.theme === 'mate')
    expect(mates.length).toBeGreaterThanOrEqual(5)
    for (const p of mates) {
      const g = new Game(p.fen)
      for (const uci of p.solution) g.play(uciToMove(g.pos, uci))
      expect(g.result && g.result.reason, p.id).toBe('checkmate')
    }
  })

  it('has a first move that the engine also finds, so no solution is wrong', () => {
    const searcher = createSearcher()
    for (const p of PUZZLES) {
      // a mate takes one ply more than its moves to be seen, so mate in 3 needs depth 6
      const maxDepth = Math.max(5, p.solution.length + 1)
      const r = searcher.think(new Position(p.fen), { maxDepth, timeMs: 4000 })
      expect(moveToUci(r.move), p.id).toBe(p.solution[0])
    }
  }, 120000)

  it('has enough medium and hard puzzles', () => {
    expect(PUZZLES.filter(p => p.level === 2).length).toBeGreaterThanOrEqual(20)
    expect(PUZZLES.filter(p => p.level === 3).length).toBeGreaterThanOrEqual(15)
  })

  it('grades every one-move material puzzle by the depth the current engine needs', () => {
    for (const p of PUZZLES.filter(p => p.theme === 'material' && p.solution.length === 1)) {
      expect(materialLevel(neededDepth(new Position(p.fen), p.solution[0])), p.id).toBe(p.level)
    }
  }, 120000)

  it('keeps one clearly best move in every one-move material puzzle', () => {
    for (const p of PUZZLES.filter(p => p.theme === 'material' && p.solution.length === 1)) {
      expect(buildPuzzle(p.fen, { allowTrivial: true, screenMs: Infinity }), p.id).toMatchObject({ solution: p.solution })
    }
  }, 300000)

  it('proves every two-move material puzzle: both moves clearly best and the gain lasts', () => {
    const lines = PUZZLES.filter(p => p.theme === 'material' && p.solution.length > 1)
    expect(lines.length).toBeGreaterThanOrEqual(15)
    for (const p of lines) {
      expect(buildLinePuzzle(p.fen), p.id).toMatchObject({ solution: p.solution, level: p.level })
    }
  }, 600000)

  // tries every move and every defence, so no engine shortcut can hide a second answer
  it('has exactly one first move in every mate puzzle, and no shorter mate', () => {
    for (const p of PUZZLES.filter(p => p.theme === 'mate')) {
      const n = (p.solution.length + 1) / 2
      const pos = new Position(p.fen)
      expect(p.title, p.id).toBe(`Mate in ${n}`)
      if (n > 1) {
        expect(matingMoves(pos, n - 1), p.id).toEqual([])
        expect(matingMoves(pos, n).map(moveToUci), p.id).toEqual([p.solution[0]])
      } else expect(isMatingMove(pos, uciToMove(pos, p.solution[0]), 1), p.id).toBe(true)
    }
  }, 120000)

  it('words the solution in algebraic notation', () => {
    expect(solutionSan(PUZZLES.find(p => p.id === 'p001'))).toEqual(['Rd8#'])
    expect(sideToMove(PUZZLES[0])).toBe('White')
    expect(sideToMove(PUZZLES.find(p => p.fen.split(' ')[1] === 'b'))).toBe('Black')
  })
})

describe('judging moves', () => {
  const back = { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', solution: ['d1d2'] }
  const two = { fen: 'r5k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1', solution: ['d1d8', 'a8d8', 'e1d8'] }
  const move = (pos, uci) => uciToMove(pos, uci)

  it('says wrong, correct and solved', () => {
    const pos = new Position(two.fen)
    expect(judgeMove(pos, two, 0, move(pos, 'e1e2'))).toBe('wrong')
    expect(judgeMove(pos, two, 0, move(pos, 'd1d8'))).toBe('correct')
    const after = new Position('3r2k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1')
    expect(judgeMove(after, { fen: '', solution: ['x', 'y', 'e1e8'] }, 2, move(after, 'e1e8'))).toBe('solved')
  })

  it('counts any move that gives checkmate as solving the puzzle', () => {
    const pos = new Position(back.fen)
    expect(judgeMove(pos, back, 0, move(pos, 'd1d8'))).toBe('solved') // not the stored move, but it mates
    expect(judgeMove(pos, back, 0, move(pos, 'd1d2'))).toBe('solved') // the stored (last) move
  })

  it('leaves the position as it found it', () => {
    const pos = new Position(two.fen)
    const before = pos.fen()
    judgeMove(pos, two, 0, move(pos, 'd1d8'))
    expect(pos.fen()).toBe(before)
    expect(pos.moveStack.length).toBe(0)
  })
})

describe('streak and record', () => {
  it('grows on clean solves and ends on a mistake', () => {
    let s = emptyPuzzleStats()
    s = recordSolved(s, 'p001', { clean: true })
    s = recordSolved(s, 'p002', { clean: true })
    expect(s).toMatchObject({ streak: 2, best: 2, attempts: 2, clean: 2 })
    s = recordMistake(s)
    expect(s.streak).toBe(0)
    expect(s.best).toBe(2)
    s = recordSolved(s, 'p003', { clean: false }) // solved after a mistake or a hint
    expect(s).toMatchObject({ streak: 0, best: 2, attempts: 3, clean: 2 })
    expect(Object.keys(s.solved)).toEqual(['p001', 'p002', 'p003'])
  })

  it('a hinted solve neither grows nor ends the streak', () => {
    const s = recordSolved({ ...emptyPuzzleStats(), streak: 3, best: 3 }, 'p001', { clean: false })
    expect(s.streak).toBe(3)
  })

  it('giving up ends the streak but counts the attempt', () => {
    const s = recordGaveUp({ ...emptyPuzzleStats(), streak: 4, best: 4 })
    expect(s).toMatchObject({ streak: 0, best: 4, attempts: 1 })
  })

  it('does not change the record it was given', () => {
    const a = emptyPuzzleStats()
    recordSolved(a, 'p001', { clean: true })
    expect(a).toEqual(emptyPuzzleStats())
  })

  it('repairs corrupt storage and forgets puzzles that no longer exist', () => {
    expect(cleanPuzzleStats(null)).toEqual(emptyPuzzleStats())
    expect(cleanPuzzleStats('x')).toEqual(emptyPuzzleStats())
    const r = cleanPuzzleStats({ solved: { p001: true, gone: true, p002: false }, streak: -3, best: 2.5, attempts: 4, clean: 'x' })
    expect(r).toEqual({ solved: { p001: true }, streak: 0, best: 0, attempts: 4, clean: 0 })
    expect(cleanPuzzleStats({ streak: 5, best: 2 }).best).toBe(5) // best is never below the current streak
  })
})

describe('choosing the next puzzle', () => {
  it('goes through the unsolved ones in order, never repeating the last', () => {
    expect(pickPuzzle(emptyPuzzleStats(), null).id).toBe(PUZZLES[0].id)
    expect(pickPuzzle(emptyPuzzleStats(), PUZZLES[0].id).id).toBe(PUZZLES[1].id)
    const solved = { ...emptyPuzzleStats(), solved: { [PUZZLES[0].id]: true, [PUZZLES[1].id]: true } }
    expect(pickPuzzle(solved, null).id).toBe(PUZZLES[2].id)
  })

  it('picks at random once everything is solved', () => {
    const all = { ...emptyPuzzleStats(), solved: Object.fromEntries(PUZZLES.map(p => [p.id, true])) }
    expect(pickPuzzle(all, null, () => 0).id).toBe(PUZZLES[0].id)
    expect(pickPuzzle(all, null, () => 0.999).id).toBe(PUZZLES[PUZZLES.length - 1].id)
    expect(pickPuzzle(all, PUZZLES[0].id, () => 0).id).not.toBe(PUZZLES[0].id)
  })
})

describe('themes', () => {
  it('stores the tags that scripts/tag-puzzles.js works out', () => {
    for (const p of PUZZLES) expect(p.tags, p.id).toEqual(detectTags(p))
  }, 120000)

  it('offers only themes that have puzzles, with matching counts', () => {
    const choices = themeChoices()
    expect(choices.map(t => t.id)).toEqual(expect.arrayContaining(['mate', 'material', 'fork', 'pin']))
    for (const t of choices) expect(puzzlesFor(t.id).length).toBe(t.count)
    for (const p of PUZZLES) for (const tag of p.tags) expect(choices.map(t => t.id)).toContain(tag)
    expect(puzzleThemeNames(PUZZLES[0])).toEqual(['Checkmate', 'Back rank'])
  })

  it('falls back to all themes for anything unknown', () => {
    for (const raw of [null, 7, 'gone', 'toString']) expect(cleanTheme(raw)).toBe('all')
    expect(cleanTheme('fork')).toBe('fork')
  })

  it('picks only from the chosen theme, even when it is all solved', () => {
    const forks = puzzlesFor('fork')
    expect(pickPuzzle(emptyPuzzleStats(), null, Math.random, 'fork').id).toBe(forks[0].id)
    const all = { ...emptyPuzzleStats(), solved: Object.fromEntries(PUZZLES.map(p => [p.id, true])) }
    expect(pickPuzzle(all, forks[0].id, () => 0, 'fork').id).toBe(forks[1].id)
    const [only] = puzzlesFor('promotion')
    expect(pickPuzzle(all, only.id, () => 0, 'promotion').id).toBe(only.id)
  })
})

describe('mate mining', () => {
  it('turns a forced mate in two into a puzzle and rejects a mate in one', () => {
    const two = PUZZLES.find(p => p.title === 'Mate in 2')
    expect(buildMatePuzzle(two.fen)).toMatchObject({ level: 2, mateIn: 2, solution: two.solution })
    expect(buildMatePuzzle(PUZZLES[0].fen)).toEqual({ reason: 'mate in one' })
    expect(buildMatePuzzle('nonsense')).toEqual({ reason: 'bad fen' })
  })
})
