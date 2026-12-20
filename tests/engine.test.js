import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { Position } from '../src/engine/position.js'
import { findBestMove, MATE } from '../src/engine/search.js'
import { moveToUci } from '../src/engine/san.js'
import { parseSquare } from '../src/engine/constants.js'

const play = (g, ...sans) => sans.forEach(s => { if (!g.playSan(s)) throw new Error('illegal ' + s) })

describe('rules', () => {
  it("detects fool's mate", () => {
    const g = new Game()
    play(g, 'f3', 'e5', 'g4', 'Qh4#')
    expect(g.result).toEqual({ winner: 'b', reason: 'checkmate' })
  })

  it('detects stalemate', () => {
    const g = new Game('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(g.result.reason).toBe('stalemate')
  })

  it('handles castling both sides and clears rights', () => {
    const g = new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    play(g, 'O-O', 'O-O-O')
    expect(g.fen).toBe('2kr3r/8/8/8/8/8/8/R4RK1 w - - 2 2')
  })

  it('refuses to castle through check', () => {
    const g = new Game('4k3/8/8/8/8/5r2/8/4K2R w K - 0 1')
    expect(g.move(parseSquare('e1'), parseSquare('g1'))).toBeNull()
  })

  it('plays en passant', () => {
    const g = new Game()
    play(g, 'e4', 'a6', 'e5', 'd5', 'exd6')
    expect(g.fen.split(' ')[0]).toBe('rnbqkbnr/1pp1pppp/p2P4/8/8/8/PPPP1PPP/RNBQKBNR')
  })

  it('promotes with the requested piece', () => {
    const g = new Game('8/P6k/8/8/8/8/8/K7 w - - 0 1')
    const e = g.move(parseSquare('a7'), parseSquare('a8'), 2)
    expect(e.san).toBe('a8=N')
  })

  it('disambiguates SAN', () => {
    const g = new Game('4k3/8/8/8/8/8/4K3/R6R w - - 0 1')
    const m = g.pos.legalMoves().find(x => moveToUci(x) === 'a1d1')
    expect(g.play(m).san).toBe('Rad1')
  })

  it('calls threefold repetition', () => {
    const g = new Game()
    play(g, 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8')
    expect(g.result.reason).toBe('threefold repetition')
  })

  it('calls insufficient material', () => {
    expect(new Game('8/8/4k3/8/8/3K4/6B1/8 w - - 0 1').result.reason).toBe('insufficient material')
    expect(new Game('8/8/4k3/8/8/3K4/6R1/8 w - - 0 1').result).toBeNull()
  })

  it('undo restores the exact position', () => {
    const g = new Game()
    play(g, 'e4', 'e5', 'Nf3')
    g.undo(); g.undo(); g.undo()
    expect(g.fen).toBe(new Game().fen)
  })

  it('rejects illegal FEN', () => {
    expect(() => new Position('8/8/8/8/8/8/8/8 w - - 0 1')).toThrow()
  })
})

describe('pgn', () => {
  it('round trips a game', () => {
    const g = new Game()
    play(g, 'e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6')
    const copy = Game.fromPgn(g.pgn({ White: 'A', Black: 'B' }))
    expect(copy.fen).toBe(g.fen)
    expect(copy.history.map(h => h.san)).toEqual(g.history.map(h => h.san))
  })
})

describe('search', () => {
  it('finds mate in one', () => {
    const pos = new Position('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
    const r = findBestMove(pos, { maxDepth: 3, timeMs: 2000 })
    expect(moveToUci(r.move)).toBe('a1a8')
    expect(r.score).toBeGreaterThan(MATE - 10)
  })

  it('wins a hanging queen', () => {
    const pos = new Position('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1')
    const r = findBestMove(pos, { maxDepth: 3, timeMs: 2000 })
    expect(moveToUci(r.move)).toBe('d2d5')
  })

  it('leaves the position untouched', () => {
    const pos = new Position()
    const before = pos.fen()
    findBestMove(pos, { maxDepth: 4, timeMs: 300 })
    expect(pos.fen()).toBe(before)
    expect(pos.moveStack.length).toBe(0)
  })
})
