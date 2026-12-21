import { describe, it, expect } from 'vitest'
import { START_FEN } from '../src/engine/constants.js'
import { Position } from '../src/engine/position.js'
import {
  allowedCastling, emptySquares, fenFromEditor, normalizeCastling, placementOf, squaresFromFen, validateSetup,
} from '../src/engine/editor.js'

const setup = (fen, patch = {}) => ({ ...squaresFromFen(fen), ...patch })
const put = (squares, name, letter) => {
  const i = (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0])
  const s = [...squares]; s[i] = letter; return s
}

describe('reading and writing FEN', () => {
  it('round trips the start position and others', () => {
    expect(fenFromEditor(setup(START_FEN))).toBe(START_FEN)
    const fen = 'r3k2r/pp1b1ppp/2n1pn2/q1pp4/3P4/2PBPN2/PP1N1PPP/R2QK2R b KQkq - 0 1'
    expect(fenFromEditor(setup(fen))).toBe(fen)
    expect(placementOf(emptySquares())).toBe('8/8/8/8/8/8/8/8')
  })

  it('puts a8 first and h1 last', () => {
    const s = squaresFromFen(START_FEN).squares
    expect(s[0]).toBe('r')
    expect(s[4]).toBe('k')
    expect(s[60]).toBe('K')
    expect(s[63]).toBe('R')
  })

  it('rejects text that is not a board', () => {
    expect(() => squaresFromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP w')).toThrow()
    expect(() => squaresFromFen('xnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - -')).toThrow()
    expect(() => squaresFromFen('9/8/8/8/8/8/8/8 w - -')).toThrow()
  })
})

describe('castling rights', () => {
  it('needs the king and rook on their home squares', () => {
    expect(allowedCastling(squaresFromFen(START_FEN).squares)).toEqual({ K: true, Q: true, k: true, q: true })
    const noRook = put(squaresFromFen(START_FEN).squares, 'h1', null)
    expect(allowedCastling(noRook)).toEqual({ K: false, Q: true, k: true, q: true })
    const movedKing = put(put(squaresFromFen(START_FEN).squares, 'e1', null), 'e2', 'K')
    expect(allowedCastling(movedKing)).toMatchObject({ K: false, Q: false })
  })

  it('keeps only the wanted rights that the pieces allow, in the standard order', () => {
    const s = put(squaresFromFen(START_FEN).squares, 'a8', null)
    expect(normalizeCastling(s, 'qkQK')).toBe('KQk')
    expect(normalizeCastling(s, '')).toBe('')
    expect(fenFromEditor({ squares: s, turn: 'w', castling: '' })).toMatch(/ w - - 0 1$/)
  })
})

describe('validateSetup', () => {
  const kings = () => put(put(emptySquares(), 'e1', 'K'), 'e8', 'k')

  it('accepts a normal position and gives a FEN the engine can load', () => {
    const r = validateSetup(setup(START_FEN))
    expect(r.ok).toBe(true)
    expect(() => new Position(r.fen)).not.toThrow()
    expect(validateSetup({ squares: kings(), turn: 'w', castling: '' }).ok).toBe(true)
  })

  it('wants exactly one king each', () => {
    for (const squares of [emptySquares(), put(emptySquares(), 'e1', 'K'), put(kings(), 'a1', 'K'), put(kings(), 'a8', 'k')]) {
      expect(validateSetup({ squares, turn: 'w', castling: '' })).toEqual({ ok: false, message: 'Each side needs exactly one king' })
    }
  })

  it('keeps pawns off the first and last rank', () => {
    const r = validateSetup({ squares: put(kings(), 'a8', 'P'), turn: 'w', castling: '' })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('a8')
    expect(validateSetup({ squares: put(kings(), 'h1', 'p'), turn: 'w', castling: '' }).ok).toBe(false)
  })

  it('limits pawns and pieces', () => {
    let s = kings()
    for (const f of 'abcdefghb') s = put(s, f + '2', 'P') // nine pawns, the last one replaces a2? no: b2 twice
    expect(validateSetup({ squares: s, turn: 'w', castling: '' }).ok).toBe(true) // only eight distinct squares
    let many = kings()
    for (let i = 0; i < 9; i++) many = put(many, 'abcdefgh'[i % 8] + (i < 8 ? '2' : '3'), 'P')
    expect(validateSetup({ squares: many, turn: 'w', castling: '' }).message).toBe('A side cannot have more than 8 pawns')
    let crowd = kings()
    for (let i = 0; i < 16; i++) crowd = put(crowd, 'abcdefgh'[i % 8] + (i < 8 ? '4' : '5'), 'N')
    expect(validateSetup({ squares: crowd, turn: 'w', castling: '' }).message).toBe('A side cannot have more than 16 pieces')
  })

  it('does not let the kings touch', () => {
    const s = put(put(emptySquares(), 'e4', 'K'), 'e5', 'k')
    expect(validateSetup({ squares: s, turn: 'w', castling: '' })).toEqual({ ok: false, message: 'The kings cannot touch' })
  })

  it('does not allow the side that just moved to be in check', () => {
    const s = put(kings(), 'e4', 'R') // a white rook gives check to the black king
    expect(validateSetup({ squares: s, turn: 'b', castling: '' }).ok).toBe(true) // Black to move: fine
    const r = validateSetup({ squares: s, turn: 'w', castling: '' }) // White to move: Black was left in check
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/^Black is in check but it is not their move/)
  })
})
