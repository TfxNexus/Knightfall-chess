import { describe, it, expect } from 'vitest'
import { LEVELS } from '../src/engine/levels.js'
import { cleanStats, emptyStats, outcomeFor, played, recordResult, scorePercent, statsFromArchive, totals } from '../src/stats.js'

describe('outcomeFor', () => {
  it('reads the result from the human side', () => {
    expect(outcomeFor('w', { winner: 'w', reason: 'checkmate' })).toBe('w')
    expect(outcomeFor('b', { winner: 'w', reason: 'checkmate' })).toBe('l')
    expect(outcomeFor('b', { winner: 'b', reason: 'resignation' })).toBe('w')
    expect(outcomeFor('w', { winner: null, reason: 'stalemate' })).toBe('d')
  })
})

describe('recordResult', () => {
  it('adds to the right level without mutating the old record', () => {
    const a = emptyStats()
    const b = recordResult(a, 3, 'w')
    expect(a[3].w).toBe(0)
    expect(b[3]).toEqual({ w: 1, l: 0, d: 0 })
    expect(recordResult(b, 3, 'd')[3]).toEqual({ w: 1, l: 0, d: 1 })
    expect(recordResult(b, 5, 'l')[5]).toEqual({ w: 0, l: 1, d: 0 })
  })

  it('ignores a level or outcome it does not know', () => {
    const a = emptyStats()
    expect(recordResult(a, 99, 'w')).toEqual(a)
    expect(recordResult(a, 1, 'x')).toEqual(a)
  })
})

describe('cleanStats', () => {
  it('has a row for every level', () => {
    expect(Object.keys(emptyStats())).toEqual(LEVELS.map(l => String(l.id)))
  })

  it('repairs corrupt storage instead of crashing', () => {
    expect(cleanStats(null)).toEqual(emptyStats())
    expect(cleanStats('nope')).toEqual(emptyStats())
    const r = cleanStats({ 1: { w: 2, l: -4, d: 'x' }, 2: 'bad', 3: { w: 1.5, l: 1, d: 0 } })
    expect(r[1]).toEqual({ w: 2, l: 0, d: 0 })
    expect(r[2]).toEqual({ w: 0, l: 0, d: 0 })
    expect(r[3]).toEqual({ w: 0, l: 1, d: 0 })
  })
})

describe('score and totals', () => {
  it('counts a draw as half a win', () => {
    expect(scorePercent({ w: 0, l: 0, d: 0 })).toBeNull()
    expect(scorePercent({ w: 1, l: 1, d: 0 })).toBe(50)
    expect(scorePercent({ w: 1, l: 0, d: 2 })).toBe(67)
    expect(scorePercent({ w: 0, l: 3, d: 0 })).toBe(0)
  })

  it('adds up across levels', () => {
    let s = emptyStats()
    s = recordResult(s, 1, 'w'); s = recordResult(s, 2, 'w'); s = recordResult(s, 5, 'l'); s = recordResult(s, 5, 'd')
    expect(totals(s)).toEqual({ w: 2, l: 1, d: 1 })
    expect(played(totals(s))).toBe(4)
  })
})

describe('statsFromArchive', () => {
  it('backfills from saved computer games only', () => {
    const archive = [
      { mode: 'computer', level: 2, white: 'You', black: 'Computer (Casual)', result: '1-0' },
      { mode: 'computer', level: 2, white: 'Computer (Casual)', black: 'You', result: '1-0' },
      { mode: 'computer', level: 4, white: 'You', black: 'Computer (Strong)', result: '1/2-1/2' },
      { mode: 'local', level: 3, white: 'White', black: 'Black', result: '1-0' },
      { mode: 'computer', level: 3, white: 'Someone', black: 'Else', result: '1-0' },
      null,
    ]
    const s = statsFromArchive(archive)
    expect(s[2]).toEqual({ w: 1, l: 1, d: 0 })
    expect(s[4]).toEqual({ w: 0, l: 0, d: 1 })
    expect(s[3]).toEqual({ w: 0, l: 0, d: 0 })
    expect(statsFromArchive('garbage')).toEqual(emptyStats())
  })
})
