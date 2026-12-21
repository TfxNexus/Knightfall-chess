import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { OPENINGS, openingFor, openingIndex } from '../src/engine/openings.js'

const nameAfter = (line, fen) => {
  const g = new Game(fen)
  for (const san of line.split(' ').filter(Boolean)) if (!g.playSan(san)) throw new Error('illegal ' + san)
  return openingFor(g.startFen, g.history)
}

describe('opening table', () => {
  it('has only legal lines and ECO codes in the right format', () => {
    expect(() => openingIndex()).not.toThrow()
    for (const [eco] of OPENINGS) expect(eco).toMatch(/^[A-E]\d\d$/)
  })

  it('never gives two entries the same position', () => {
    expect(openingIndex().size).toBe(OPENINGS.length)
  })
})

describe('openingFor', () => {
  it('names the Ruy Lopez and the Sicilian', () => {
    expect(nameAfter('e4 e5 Nf3 Nc6 Bb5').name).toBe('Ruy Lopez')
    expect(nameAfter('e4 c5').name).toBe('Sicilian Defense')
  })

  it('narrows to the most specific variation', () => {
    const r = nameAfter('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6')
    expect(r).toEqual({ eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' })
  })

  it('recognises transpositions', () => {
    expect(nameAfter('d4 Nf6 c4 e6 Nc3 Bb4').name).toBe('Nimzo-Indian Defense')
    expect(nameAfter('c4 Nf6 Nc3 e6 d4 Bb4').name).toBe('Nimzo-Indian Defense')
  })

  it('keeps the last known name once the game leaves theory', () => {
    const r = nameAfter('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O')
    expect(r.name).toBe('Ruy Lopez: Closed Variation')
  })

  it('shows nothing for an empty game, an unknown opening or a custom start position', () => {
    expect(nameAfter('')).toBeNull()
    expect(nameAfter('h4 h5')).toBeNull()
    expect(nameAfter('e4', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')).toBeNull()
  })
})
