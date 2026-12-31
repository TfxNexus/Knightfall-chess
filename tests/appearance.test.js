import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { THEMES, PIECE_SETS, LOOK, cleanAppearance, upgradeLook } from '../src/ui/appearance.js'
import { PIECE_SHAPES } from '../src/ui/pieceSets.jsx'

const css = readFileSync('src/chess.css', 'utf8')
const defaults = { theme: 'green', pieceSet: 'classic', outlinePieces: false }

describe('themes', () => {
  it('has a CSS rule for every theme the settings panel offers', () => {
    for (const [id] of THEMES) {
      if (id === 'dusk') continue // the default colours live on .kf itself
      expect(css, id).toContain(`.kf[data-theme='${id}']`)
    }
  })

  it('lists each theme once, with real colours', () => {
    expect(new Set(THEMES.map(t => t[0])).size).toBe(THEMES.length)
    expect(THEMES.length).toBeGreaterThanOrEqual(8)
    for (const [, , light, dark] of THEMES) {
      expect(light).toMatch(/^#[0-9a-f]{6}$/i)
      expect(dark).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})

describe('piece sets', () => {
  it('draws all six pieces in every set', () => {
    for (const [id] of PIECE_SETS) {
      for (const type of ['p', 'n', 'b', 'r', 'q', 'k']) expect(PIECE_SHAPES[id][type], `${id} ${type}`).toBeTruthy()
    }
  })

  it('offers a second set', () => {
    expect(PIECE_SETS.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps all appearance CSS under .kf so the app can be embedded', () => {
    const rules = css.split('\n').filter(l => /data-piece-style|\.kf-piece\[/.test(l))
    expect(rules.length).toBeGreaterThan(0)
    for (const l of rules) expect(l.startsWith('.kf'), l).toBe(true)
  })
})

describe('upgradeLook', () => {
  it('moves a save holding the old default board to Dusk once', () => {
    expect(upgradeLook({ theme: 'green', sound: false })).toEqual({ look: LOOK, theme: 'dusk', sound: false })
    expect(upgradeLook({ look: LOOK, theme: 'green' }).theme).toBe('green') // picked again later
  })

  it('leaves a chosen board alone and survives an empty save', () => {
    expect(upgradeLook({ theme: 'walnut' }).theme).toBe('walnut')
    expect(upgradeLook({})).toEqual({ look: LOOK })
    expect(upgradeLook(null)).toEqual({ look: LOOK })
  })
})

describe('cleanAppearance', () => {
  it('keeps valid saved values', () => {
    const s = { theme: 'midnight', pieceSet: 'flat', outlinePieces: true, sound: false }
    expect(cleanAppearance(s, defaults)).toEqual(s)
  })

  it('falls back for unknown or malformed values and keeps other settings', () => {
    const r = cleanAppearance({ theme: 'neon', pieceSet: 7, outlinePieces: 'yes', sound: false }, defaults)
    expect(r).toEqual({ theme: 'green', pieceSet: 'classic', outlinePieces: false, sound: false })
  })
})
