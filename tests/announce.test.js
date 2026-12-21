import { describe, it, expect } from 'vitest'
import { Game } from '../src/engine/game.js'
import { announcementFor, describeMove } from '../src/ui/announce.js'

const play = (g, ...sans) => { for (const s of sans) if (!g.playSan(s)) throw new Error('illegal ' + s); return g }
const last = g => g.history[g.history.length - 1]

describe('describeMove', () => {
  it('describes a quiet move and a capture', () => {
    const g = play(new Game(), 'e4', 'd5')
    expect(describeMove(g.history[0])).toBe('White pawn e2 to e4.')
    play(g, 'exd5')
    expect(describeMove(last(g))).toBe('White pawn e4 to d5, captures pawn.')
  })

  it('describes castling', () => {
    const g = play(new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'O-O', 'O-O-O')
    expect(describeMove(g.history[0])).toBe('White castles kingside.')
    expect(describeMove(g.history[1])).toBe('Black castles queenside.')
  })

  it('describes promotion with a capture and check', () => {
    const g = play(new Game('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1'), 'axb8=Q+')
    expect(describeMove(last(g))).toBe('White pawn a7 to b8, captures knight, promotes to queen, check.')
  })

  it('says checkmate', () => {
    const g = play(new Game(), 'f3', 'e5', 'g4', 'Qh4#')
    expect(describeMove(last(g))).toBe('Black queen d8 to h4, checkmate.')
  })
})

describe('announcementFor', () => {
  it('announces the newest move and the result when the game ends', () => {
    const g = play(new Game(), 'f3', 'e5', 'g4', 'Qh4#')
    expect(announcementFor(g, 4)).toBe('Black queen d8 to h4, checkmate. Game over. Black won by checkmate.')
  })

  it('says where you are when stepping through history', () => {
    const g = play(new Game(), 'e4', 'e5', 'Nf3')
    expect(announcementFor(g, 2)).toBe('Move 2 of 3. Black pawn e7 to e5.')
    expect(announcementFor(g, 0)).toBe('Start position.')
  })

  it('is silent before any move', () => {
    expect(announcementFor(new Game(), 0)).toBe('')
  })
})
