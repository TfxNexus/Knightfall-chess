// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { FIRST_MOVE_MS, act, arm, flagFall, newRoom, takeSeat } from '../src/online/room.js'
import { NEW_GAMES, eloDelta, kFor, mainPool, migrateRatings, poolOf, ratingChange, showRating, whiteScore } from '../src/online/rating.js'
import { Room, User } from '../server/worker.js'
import { Leaderboard } from '../server/leaderboard.js'

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env } } }))

const store = () => {
  const data = new Map()
  return {
    data,
    get: async k => data.get(k),
    put: async (k, v) => (typeof k === 'string' ? data.set(k, v) : Object.entries(k).forEach(e => data.set(...e))),
    delete: async k => [k].flat().forEach(key => data.delete(key)),
    list: async ({ prefix }) => new Map([...data].filter(([key]) => key.startsWith(prefix))),
  }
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
    // two new players in a 10 minute game, so both move by the new-player K in Rapid
    expect([await users.x.getRating('rapid'), await users.y.getRating('rapid')]).toEqual([1224, 1176])
  })
})

describe('rating pools', () => {
  const env = (users, board) => ({
    LEADERBOARD: { idFromName: n => n, get: () => board || { update: async () => {} } },
    USERS: { idFromName: n => n, get: n => (users[n] ||= new User({ storage: store() }, {})) },
  })
  const rate = async (users, tc, players, id = 'game-1', board) => {
    const storage = store()
    await storage.put('room', { ...seated(), tc, rated: true, resigned: 'b', players })
    return new Room({ storage, id }, env(users, board)).settle()
  }

  it('puts every timed control in a pool and leaves untimed games out', () => {
    expect([poolOf('bullet-1'), poolOf('blitz-3-2'), poolOf('rapid-30'), poolOf('none'), poolOf(undefined)]).toEqual(['bullet', 'blitz', 'rapid', null, null])
  })

  it('moves new players faster until their rating settles', () => {
    expect(kFor(0)).toBe(48)
    expect(kFor(NEW_GAMES - 1)).toBe(48)
    expect(kFor(NEW_GAMES)).toBe(32)
    expect(ratingChange(1200, 1200, 1, 0)).toBe(24)
    expect(ratingChange(1200, 1200, 1, 40)).toBe(eloDelta(1200, 1200, 1))
    expect([showRating(1250, 3), showRating(1250, NEW_GAMES)]).toEqual(['1250?', '1250'])
  })

  it('seeds every pool from an old single rating', () => {
    expect(migrateRatings(undefined, 1350, 22)).toEqual({ bullet: { rating: 1350, games: 22 }, blitz: { rating: 1350, games: 22 }, rapid: { rating: 1350, games: 22 } })
    expect(migrateRatings(undefined, undefined, 0).rapid).toEqual({ rating: 1200, games: 0 })
    expect(mainPool({ bullet: { games: 9 }, blitz: { games: 2 }, rapid: { games: 9 } })).toBe('bullet')
    expect(mainPool({ bullet: { games: 1 }, blitz: { games: 1 }, rapid: { games: 1 } })).toBe('blitz')
  })

  it('keeps an existing player out of the new-player period after the update', async () => {
    const storage = store()
    await storage.put({ rating: 1400, games: Array.from({ length: 20 }, (_, i) => ({ id: `old-${i}`, rated: true, delta: 5, score: 1 })) })
    const old = new User({ storage }, {})
    expect(await old.getPool('rapid')).toEqual({ rating: 1400, games: 20 })
    await old.record('new-1', 10, 'rapid')
    expect(await old.getRatings()).toMatchObject({ rapid: { rating: 1410, games: 21 }, blitz: { rating: 1400, games: 20 } })
  })

  it('rates a game only in its own pool, with each player on their own K', async () => {
    const users = {}
    users.vet = new User({ storage: store() }, {})
    await users.vet.ctx.storage.put('ratings', { bullet: { rating: 1200, games: 30 }, blitz: { rating: 1200, games: 30 }, rapid: { rating: 1200, games: 30 } })
    const room = await rate(users, 'bullet-1', { w: 'vet', b: 'new' })
    expect(room.rating).toMatchObject({ pool: 'bullet', w: { delta: 16, now: 1216, provisional: false }, b: { delta: -24, now: 1176, provisional: true } })
    expect(await users.new.getRatings()).toMatchObject({ bullet: { rating: 1176, games: 1 }, blitz: { rating: 1200, games: 0 } })
    expect((await users.vet.getGames())[0]).toMatchObject({ pool: 'bullet', delta: 16, rated: true })
  })

  it('keeps one leaderboard per pool and moves old entries into each', async () => {
    const storage = store()
    await storage.put({ 'p:a': { name: 'Ann', rating: 1300 }, 'p:b': { name: 'Bo', rating: 1250 } })
    const board = new Leaderboard({ storage }, {})
    await board.update('b', 'Bo', 1350, 'blitz', true)
    expect([...storage.data.keys()].filter(k => k.startsWith('p:'))).toEqual([])
    expect((await board.top('blitz')).map(p => [p.sub, p.rating, !!p.provisional])).toEqual([['b', 1350, true], ['a', 1300, false]])
    expect((await board.top('rapid')).map(p => [p.sub, p.rating])).toEqual([['a', 1300], ['b', 1250]])
  })
})
