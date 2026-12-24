// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CLAIM_MS, act, newRoom, takeSeat } from '../src/online/room.js'

describe('claiming an abandoned game', () => {
  const start = () => {
    let room = takeSeat(takeSeat(newRoom('unlimited'), 'a').room, 'b').room
    room = act(room, 'w', { type: 'move', uci: 'e2e4' }, 1).room
    return act(room, 'b', { type: 'move', uci: 'e7e5' }, 2).room
  }
  it('needs the opponent to have been gone long enough', () => {
    const claim = (room, now) => act(room, 'w', { type: 'claim' }, now)
    expect(claim(start(), CLAIM_MS * 2).error).toBeTruthy()
    const gone = { ...start(), away: { b: 100 } }
    expect(claim(gone, 100 + CLAIM_MS - 1).error).toBeTruthy()
    expect(claim(gone, 100 + CLAIM_MS).room).toMatchObject({ resigned: 'b', abandoned: true })
  })
})
