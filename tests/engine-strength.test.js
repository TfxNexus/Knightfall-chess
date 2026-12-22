import { describe, it, expect } from 'vitest'
import { Position } from '../src/engine/position.js'
import { Game } from '../src/engine/game.js'
import { evaluate } from '../src/engine/evaluate.js'
import { createSearcher } from '../src/engine/search.js'
import { handleRequest } from '../src/engine/request.js'
import { BOOK_LINES, bookIndex, bookMove } from '../src/engine/book.js'
import { allocateTime } from '../src/engine/timing.js'
import { LEVELS } from '../src/engine/levels.js'
import { moveToUci } from '../src/engine/san.js'
import { START_FEN } from '../src/engine/constants.js'

// Swap the colours and flip the board: the evaluation of the result must be the same, because
// the side to move is evaluated from its own point of view.
function mirror(fen) {
  const [placement, turn, castling, ep] = fen.split(' ')
  const flipCase = c => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())
  const rows = placement.split('/').reverse().map(r => [...r].map(c => (/[a-zA-Z]/.test(c) ? flipCase(c) : c)).join(''))
  const rights = castling === '-' ? '-' : [...castling].map(flipCase).sort((a, b) => 'KQkq'.indexOf(a) - 'KQkq'.indexOf(b)).join('')
  const mep = ep === '-' ? '-' : ep[0] + String(9 - Number(ep[1]))
  return `${rows.join('/')} ${turn === 'w' ? 'b' : 'w'} ${rights} ${mep} 0 1`
}

const FENS = [
  START_FEN,
  'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
  'r3k2r/pp1b1ppp/2n1pn2/q1pp4/3P4/2PBPN2/PP1N1PPP/R2QK2R w KQkq - 0 9',
  '2r3k1/pp3ppp/8/3p4/3P4/2R2P2/PP4PP/6K1 w - - 0 25',
  '8/5pk1/6p1/7p/P6P/6P1/5PK1/8 b - - 0 40',
  'rnbq1rk1/pp3ppp/4pn2/2bp4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 b - - 0 8',
  '6k1/R4ppp/8/3P4/8/8/r4PPP/6K1 w - - 0 1', // passed pawn and rooks on the seventh
  '7k/8/5K2/8/8/8/8/Q7 w - - 0 1', // bare king
]

describe('evaluation', () => {
  it('is symmetric between White and Black', () => {
    for (const fen of FENS) {
      // + 0 turns a possible -0 into 0
      expect(evaluate(new Position(mirror(fen))) + 0, fen).toBe(evaluate(new Position(fen)) + 0)
    }
  })

  it('likes a rook on an open file more than one behind its own pawn', () => {
    const closed = evaluate(new Position('4k3/p7/8/8/8/8/P7/R3K3 w - - 0 1')) // own pawn on the rook's file
    const open = evaluate(new Position('4k3/7p/8/8/8/8/P7/3RK3 w - - 0 1')) // no pawns on the rook's file
    expect(open).toBeGreaterThan(closed)
  })

  it('rewards a rook on a semi-open file less than on an open file', () => {
    // the black pawn is on the d-file (semi-open for the rook) or the e-file (open d-file)
    const semi = evaluate(new Position('6k1/3p4/8/8/8/8/8/3RK3 w - - 0 1'))
    const open = evaluate(new Position('6k1/4p3/8/8/8/8/8/3RK3 w - - 0 1'))
    expect(open - semi).toBeGreaterThanOrEqual(10)
  })

  it('values an intact pawn shield over a shattered one in the middlegame', () => {
    const safe = new Position('r2q1rk1/ppp2ppp/2np1n2/4p3/4P3/2NP1N2/PPP2PPP/R2Q1RK1 w - - 0 9')
    const shattered = new Position('r2q1rk1/ppp2ppp/2np1n2/4p3/4P3/2NP1N2/PPP5/R2Q1RK1 w - - 0 9')
    expect(evaluate(safe)).toBeGreaterThan(evaluate(shattered))
  })

  it('gives a hemmed in knight less credit than a free one', () => {
    const free = evaluate(new Position('4k3/pppppppp/8/8/3N4/8/8/4K3 w - - 0 1'))
    const cramped = evaluate(new Position('4k3/pppppppp/8/8/8/8/8/N3K3 w - - 0 1'))
    expect(free).toBeGreaterThan(cramped)
  })

  it('still counts material first', () => {
    const up = evaluate(new Position('4k3/8/8/8/8/8/PPPP4/4K2Q w - - 0 1'))
    const level = evaluate(new Position('4k2q/pppp4/8/8/8/8/PPPP4/4K2Q w - - 0 1'))
    expect(up).toBeGreaterThan(level + 600)
  })
})

describe('search still plays good chess', () => {
  const best = (fen, ms = 3000, maxDepth = 6) => {
    const pos = new Position(fen)
    const r = createSearcher().think(pos, { maxDepth, timeMs: ms })
    return moveToUci(r.move)
  }

  it('finds mate in two', () => {
    // Qb6+ Kxb6 and then Ba5#? use a classic: back rank, Rd8+ Rxd8 Rxd8#
    expect(best('3r2k1/5ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1')).toBe('d1d8')
  })

  it('wins a piece with a fork', () => {
    expect(best('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 2000, 5)).toBe('d5c7')
  })

  it('takes a hanging queen', () => {
    expect(best('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 2000, 4)).toBe('d1d5')
  })

  it('leaves the position untouched', () => {
    const pos = new Position(FENS[2])
    const before = pos.fen()
    createSearcher().think(pos, { maxDepth: 4, timeMs: 400 })
    expect(pos.fen()).toBe(before)
  })
})

describe('opening book', () => {
  it('has only legal lines', () => {
    expect(() => bookIndex()).not.toThrow()
    expect(BOOK_LINES.length).toBeGreaterThanOrEqual(30)
  })

  it('answers from the start position with a legal move', () => {
    const pos = new Position(START_FEN)
    const m = bookMove(pos)
    expect(pos.legalMoves().some(x => moveToUci(x) === moveToUci(m))).toBe(true)
  })

  it('picks by weight and can be made repeatable', () => {
    const pos = new Position(START_FEN)
    expect(moveToUci(bookMove(pos, () => 0))).toBe('e2e4') // first, most common choice
    expect(moveToUci(bookMove(pos, () => 0.999))).toBe('g1f3') // last choice in the table
    const weights = [...bookIndex().get(START_FEN.split(' ').slice(0, 3).join(' ')).values()]
    expect(weights[0]).toBe(Math.max(...weights)) // e4 is the most common first move
    expect(bookMove(pos, () => 0.5)).toBeTruthy()
  })

  it('stays in book after a transposition', () => {
    const g = new Game()
    for (const s of ['c4', 'Nf6', 'Nc3', 'e6', 'd4', 'Bb4']) g.playSan(s) // reaches the Nimzo-Indian a different way
    expect(bookMove(g.pos)).toBeTruthy()
  })

  it('is silent when the position is out of book', () => {
    const g = new Game()
    for (const s of ['h4', 'a5']) g.playSan(s)
    expect(bookMove(g.pos)).toBeNull()
    expect(bookMove(new Position('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'))).toBeNull()
  })

  it('is used by the levels that opt in, and skipped by the others', () => {
    const noBook = LEVELS.filter(l => !l.book).map(l => l.id)
    expect(noBook).toEqual([1, 2])
    const seen = r => r.book === true
    expect(seen(handleRequest(createSearcher(), { type: 'best', startFen: START_FEN, moves: [], level: 3 }))).toBe(true)
    expect(seen(handleRequest(createSearcher(), { type: 'best', startFen: START_FEN, moves: [], level: 1 }))).toBe(false)
  })
})

describe('time management', () => {
  it('uses the level cap when the game has no clock', () => {
    expect(allocateTime({ baseMs: 1500, clock: null })).toBe(1500)
    expect(allocateTime({ baseMs: 1500, clock: { ms: 0 } })).toBe(1500)
  })

  it('never exceeds the level cap, even with a lot of time', () => {
    expect(allocateTime({ baseMs: 700, clock: { ms: 600000, incMs: 0 }, ply: 0 })).toBe(700)
  })

  it('spends less as the clock runs down and never more than a quarter of it', () => {
    const at = ms => allocateTime({ baseMs: 3500, clock: { ms, incMs: 0 }, ply: 20 })
    expect(at(60000)).toBeGreaterThan(at(10000))
    expect(at(10000)).toBeGreaterThan(at(2000))
    expect(at(10000)).toBeLessThanOrEqual(2500)
    expect(at(400)).toBeLessThanOrEqual(100)
  })

  it('adds most of the increment', () => {
    const without = allocateTime({ baseMs: 3500, clock: { ms: 8000, incMs: 0 }, ply: 20 })
    const withInc = allocateTime({ baseMs: 3500, clock: { ms: 8000, incMs: 2000 }, ply: 20 })
    expect(withInc).toBeGreaterThan(without)
  })

  it('always thinks for at least a moment', () => {
    expect(allocateTime({ baseMs: 3500, clock: { ms: 5000, incMs: 0 }, ply: 70 })).toBeGreaterThanOrEqual(30)
  })

  it('passes the budget to the search', () => {
    let seen = null
    const fake = { think: (_pos, opts) => { seen = opts; return { move: null, score: 0, depth: 0 } } }
    handleRequest(fake, { type: 'best', startFen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', moves: [], level: 5, clock: { ms: 4000, incMs: 0 } })
    expect(seen.timeMs).toBeLessThanOrEqual(1000)
    expect(seen.maxDepth).toBe(LEVELS[4].maxDepth)
  })

  it('stops early enough that a search with a small budget returns on time', () => {
    const pos = new Position('r3k2r/pp1b1ppp/2n1pn2/q1pp4/3P4/2PBPN2/PP1N1PPP/R2QK2R w KQkq - 0 9')
    const t0 = Date.now()
    const r = createSearcher().think(pos, { maxDepth: 12, timeMs: 300 })
    expect(Date.now() - t0).toBeLessThan(900)
    expect(r.move).toBeTruthy()
  })
})

describe('interrupted searches', () => {
  it('unwind takes back moves and null moves in the right order', () => {
    const pos = new Position(FENS[2])
    const before = pos.fen()
    const s = createSearcher()
    s.baseLen = pos.moveStack.length
    pos.makeMove(pos.legalMoves()[0])
    pos.makeNull()
    pos.makeMove(pos.legalMoves()[0])
    pos.makeNull()
    s.unwind(pos)
    expect(pos.fen()).toBe(before)
    expect(pos.moveStack.length).toBe(0)
    expect(pos.hashStack.length).toBe(1)
  })

  it('always restores the position when the time runs out mid-search', () => {
    // very short budgets cut searches off at random points, including inside null moves
    for (const fen of FENS) {
      for (let i = 0; i < 6; i++) {
        const pos = new Position(fen)
        const before = pos.fen()
        const s = createSearcher()
        s.think(pos, { maxDepth: 12, timeMs: 1 + i })
        expect(pos.fen()).toBe(before)
        expect(pos.moveStack.length).toBe(0)
      }
    }
  })
})

describe('endgame evaluation', () => {
  const score = fen => evaluate(new Position(fen)) // every position here has White to move

  it('likes a passed pawn more when its own king is near and the enemy king is far', () => {
    const escorted = score('7k/8/8/3PK3/8/8/8/8 w - - 0 1')
    const caught = score('3k4/8/8/3P4/8/8/8/4K3 w - - 0 1')
    expect(escorted).toBeGreaterThan(caught + 50)
  })

  it('rewards a rook on the seventh rank that boxes the king in', () => {
    const seventh = score('6k1/R7/8/8/8/8/5PPP/6K1 w - - 0 1')
    const third = score('6k1/8/8/8/8/R7/5PPP/6K1 w - - 0 1')
    expect(seventh).toBeGreaterThan(third)
  })

  it('drives a bare king to the edge with the stronger king close by', () => {
    const cornered = score('7k/8/5K2/8/8/8/8/Q7 w - - 0 1')
    const central = score('8/8/8/3k4/8/8/8/Q3K3 w - - 0 1')
    expect(cornered).toBeGreaterThan(central + 30)
  })
})
