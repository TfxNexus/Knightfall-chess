import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { compactPgn, encodePgn, decodePgn, readShareHash, shareUrl } from '../src/share.js'

const sampleGame = () => {
  const g = new Game()
  for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']) g.playSan(s)
  return g
}

describe('share encoding', () => {
  it('round trips a PGN, including non-ASCII player names', () => {
    const pgn = sampleGame().pgn({ White: 'Zoë', Black: '李雷' })
    expect(decodePgn(encodePgn(pgn))).toBe(compactPgn(pgn))
    expect(decodePgn(encodePgn(pgn))).toContain('Zoë')
    expect(decodePgn(encodePgn(pgn))).toContain('李雷')
  })

  it('uses only URL-safe characters', () => {
    // a long game makes it very likely that + and / would appear in plain base64
    const g = new Game()
    for (const s of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) g.playSan(s)
    for (const pgn of [g.pgn({ White: '???>>>', Black: '~~~???' }), sampleGame().pgn()]) {
      expect(encodePgn(pgn)).toMatch(/^[A-Za-z0-9_-]+$/)
    }
  })

  it('drops tags that carry no information', () => {
    const compact = compactPgn(sampleGame().pgn({ White: 'A', Black: 'B' }))
    expect(compact).not.toMatch(/\[(Event|Site|Date|Round)/)
    expect(compact).toContain('[White "A"]')
    expect(compact).toContain('1. e4 e5')
  })

  it('keeps FEN and SetUp so custom positions survive', () => {
    const g = new Game('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')
    g.playSan('e4')
    const back = Game.fromPgn(decodePgn(encodePgn(g.pgn())))
    expect(back.fen).toBe(g.fen)
  })

  it('rebuilds the exact same game', () => {
    const g = sampleGame()
    const back = Game.fromPgn(decodePgn(encodePgn(g.pgn())))
    expect(back.fen).toBe(g.fen)
    expect(back.history.map(h => h.san)).toEqual(g.history.map(h => h.san))
  })
})

describe('readShareHash', () => {
  it('ignores hashes that are not share links', () => {
    expect(readShareHash('')).toBeNull()
    expect(readShareHash('#section-2')).toBeNull()
    expect(readShareHash(undefined)).toBeNull()
  })

  it('reads a valid link', () => {
    const pgn = sampleGame().pgn()
    expect(readShareHash('#pgn=' + encodePgn(pgn)).pgn).toBe(compactPgn(pgn))
  })

  it('reports unreadable links instead of throwing', () => {
    expect(readShareHash('#pgn=')).toEqual({ error: true })
    expect(readShareHash('#pgn=!!!not base64!!!')).toEqual({ error: true })
    expect(readShareHash('#pgn=_w')).toEqual({ error: true }) // bytes that are not valid UTF-8
  })
})

describe('shareUrl', () => {
  it('keeps the page address and adds the hash', () => {
    const url = shareUrl(sampleGame().pgn(), { origin: 'https://example.com', pathname: '/chess/', search: '?a=1' })
    expect(url.startsWith('https://example.com/chess/?a=1#pgn=')).toBe(true)
  })
})
