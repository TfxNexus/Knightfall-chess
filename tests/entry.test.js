import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { Position } from '../src/engine/position.js'
import { parseTypedMove } from '../src/engine/entry.js'
import { moveToUci } from '../src/engine/san.js'

const uciOf = (fen, text) => {
  const r = parseTypedMove(new Position(fen), text)
  return r.move ? moveToUci(r.move) : r
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseTypedMove: ordinary moves', () => {
  it('reads SAN, coordinate notation and casual spelling', () => {
    for (const t of ['e4', 'E4', 'e2e4', 'E2E4', ' e4 ', 'e4!', 'e2-e4']) expect(uciOf(START, t)).toBe('e2e4')
    for (const t of ['Nf3', 'nf3', 'NF3', 'Nf3+', 'Ngf3', 'g1f3']) expect(uciOf(START, t)).toBe('g1f3')
  })

  it('treats a lower case b as a pawn first and a bishop second', () => {
    const afterE4E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    expect(uciOf(afterE4E5, 'bc4')).toBe('f1c4')
    expect(uciOf(afterE4E5, 'Bc4')).toBe('f1c4')
    expect(uciOf(afterE4E5, 'b4')).toBe('b2b4')
  })

  it('accepts captures with or without the x', () => {
    const g = new Game()
    for (const s of ['e4', 'd5']) g.playSan(s)
    expect(uciOf(g.fen, 'exd5')).toBe('e4d5')
    expect(uciOf(g.fen, 'ed5')).toBe('e4d5')
    expect(uciOf(g.fen, 'e4xd5')).toBe('e4d5')
  })

  it('plays en passant', () => {
    const g = new Game()
    for (const s of ['e4', 'a6', 'e5', 'd5']) g.playSan(s)
    expect(uciOf(g.fen, 'exd6')).toBe('e5d6')
  })

  it('does not change the position it reads', () => {
    const pos = new Position(START)
    parseTypedMove(pos, 'Nf3')
    parseTypedMove(pos, 'zzz')
    expect(pos.fen()).toBe(START)
    expect(pos.moveStack.length).toBe(0)
  })
})

describe('parseTypedMove: castling', () => {
  const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
  it('accepts every common spelling', () => {
    for (const t of ['O-O', 'o-o', '0-0', 'O-O+']) expect(uciOf(fen, t)).toBe('e1g1')
    for (const t of ['O-O-O', 'o-o-o', '0-0-0']) expect(uciOf(fen, t)).toBe('e1c1')
  })

  it('explains when castling is not possible', () => {
    const r = parseTypedMove(new Position('4k3/8/8/8/8/5r2/8/4K2R w K - 0 1'), 'O-O')
    expect(r.error).toBe('illegal')
    expect(r.message).toMatch(/castle/)
  })
})

describe('parseTypedMove: promotion', () => {
  const fen = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
  it('accepts the promotion piece in several forms', () => {
    for (const t of ['a8=Q', 'a8Q', 'a8q', 'A8=Q', 'a7a8q']) expect(uciOf(fen, t)).toBe('a7a8q')
    expect(uciOf(fen, 'a8=N')).toBe('a7a8n')
    expect(uciOf(fen, 'a7a8r')).toBe('a7a8r')
  })

  it('asks for the piece instead of guessing', () => {
    for (const t of ['a8', 'a7a8']) {
      const r = parseTypedMove(new Position(fen), t)
      expect(r.error).toBe('promotion')
      expect(r.message).toMatch(/promotion piece/)
    }
  })
})

describe('parseTypedMove: disambiguation', () => {
  const fen = '4k3/8/8/8/8/8/4K3/R6R w - - 0 1'
  it('lists the choices when two pieces can move', () => {
    const r = parseTypedMove(new Position(fen), 'Rd1')
    expect(r.error).toBe('ambiguous')
    expect(r.options.sort()).toEqual(['Rad1', 'Rhd1'])
  })

  it('accepts the disambiguated forms', () => {
    expect(uciOf(fen, 'Rad1')).toBe('a1d1')
    expect(uciOf(fen, 'rhd1')).toBe('h1d1')
    expect(uciOf(fen, 'Ra1d1')).toBe('a1d1')
    expect(uciOf(fen, 'R1d1')).toMatchObject({ error: 'ambiguous' })
  })
})

describe('parseTypedMove: errors', () => {
  it('reports empty, illegal and unreadable input', () => {
    const pos = new Position(START)
    expect(parseTypedMove(pos, '').error).toBe('empty')
    expect(parseTypedMove(pos, '   ').error).toBe('empty')
    expect(parseTypedMove(pos, 'e5').error).toBe('illegal')
    expect(parseTypedMove(pos, 'e2e5').error).toBe('illegal')
    expect(parseTypedMove(pos, 'Bc4').error).toBe('illegal')
    expect(parseTypedMove(pos, 'hello').error).toBe('illegal')
    expect(parseTypedMove(pos, 'e5').message).toBe('e5 is not a legal move here')
  })

  it('rejects moves that leave the king in check', () => {
    // the knight on e2 is pinned to the king by the rook on e8
    const fen = '4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1'
    expect(parseTypedMove(new Position(fen), 'Nc3').error).toBe('illegal')
  })
})
