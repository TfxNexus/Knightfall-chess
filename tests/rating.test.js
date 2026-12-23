// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { FIRST_MOVE_MS, act, arm, flagFall, newRoom, takeSeat } from '../src/online/room.js'
import { eloDelta, whiteScore } from '../src/online/rating.js'
import { Room, User } from '../server/worker.js'

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env } } }))

const store = () => {
  const data = new Map()
  return { get: async k => data.get(k), put: async (k, v) => (typeof k === 'string' ? data.set(k, v) : Object.entries(k).forEach(e => data.set(...e))) }
}
const seated = () => arm(takeSeat(takeSeat(newRoom(), 'a').room, 'b').room, 0)

describe('elo', () => {
  it('moves points towards the winner', () => {
    expect(eloDelta(1200, 1200, 1)).toBe(16)
    expect(eloDelta(1200, 1200, 0.5)).toBe(0)
    expect(eloDelta(1600, 1200, 0)).toBe(-29)
  })

  it('aborts when a side never moves', () => {
    const idle = flagFall(seated(), FIRST_MOVE_MS)
    expect(idle.aborted).toBe(true)
    expect(whiteScore(idle)).toBeNull()
    const oneMove = act(seated(), 'w', { type: 'move', uci: 'e2e4' }, 1).room
    expect(flagFall(oneMove, 1 + FIRST_MOVE_MS).aborted).toBe(true)
  })

  it('needs both players for a draw or a rematch, then swaps colours', () => {
    const send = (room, color, type, uci) => act(room, color, { type, uci }, 1).room
    let room = send(send(seated(), 'w', 'move', 'e2e4'), 'b', 'move', 'e7e5')
    room = send(room, 'w', 'draw')
    expect(send(room, 'w', 'draw').drawn).toBeUndefined()
    room = send(room, 'b', 'draw')
    expect(whiteScore(room)).toBe(0.5)
    room = send(send(room, 'w', 'rematch'), 'b', 'rematch')
    expect(room).toMatchObject({ moves: [], round: 1, seats: { w: 'b', b: 'a' } })
  })

  it('rates a game once, and only between two different players', async () => {
    const users = {}
    const env = { LEADERBOARD: { idFromName: n => n, get: () => ({ update: async () => {} }) }, USERS: { idFromName: n => n, get: n => (users[n] ||= new User({ storage: store() }, {})) } }
    const play = async players => {
      const storage = store()
      await storage.put('room', { ...seated(), rated: true, resigned: 'b', players })
      const room = new Room({ storage, id: 'game-1' }, env)
      await room.settle()
      return room.settle()
    }
    expect((await play({ w: 'x', b: 'x' })).rating).toBeUndefined()
    await play({ w: 'x', b: 'y' })
    await play({ w: 'x', b: 'y' }) // the same game id again
    expect([await users.x.getRating(), await users.y.getRating()]).toEqual([1216, 1184])
  })
})
