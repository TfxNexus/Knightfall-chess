// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { pairUp } from '../src/online/queue.js'
import { sign } from '../server/auth.js'
import { Matchmaker } from '../server/matchmaker.js'

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env } } }))

const player = (sub, rating, since = 0, tc = 'blitz-5') => ({ sub, rating, since, tc })

describe('matchmaking', () => {
  it('pairs close ratings and widens the range with waiting', () => {
    const far = [player('a', 1200), player('b', 1500)]
    expect(pairUp(far, 0)).toEqual([])
    expect(pairUp(far, 20000)).toHaveLength(1)
    const [[, match]] = pairUp([player('a', 1200), player('b', 1290), player('c', 1210)], 0)
    expect(match.sub).toBe('c')
  })

  it('never pairs one account with itself or across time controls', () => {
    expect(pairUp([player('a', 1200), player('a', 1200)], 0)).toEqual([])
    expect(pairUp([player('a', 1200), player('b', 1200, 0, 'rapid-10')], 0)).toEqual([])
  })

  it('puts two signed-in players into one rated room', async () => {
    const sockets = [], rooms = []
    const socket = () => {
      let attached = null
      const s = { sent: [], send: m => s.sent.push(JSON.parse(m)), close() {}, serializeAttachment: a => { attached = a }, deserializeAttachment: () => attached }
      sockets.push(s)
      return s
    }
    const env = {
      SESSION_SECRET: 'secret',
      USERS: { idFromName: n => n, get: () => ({ getRating: async () => 1200, getName: async () => null }) },
      ROOMS: { idFromName: n => n, get: () => ({ setupRated: async d => rooms.push(d) }) },
    }
    const queue = new Matchmaker({ getWebSockets: () => sockets, storage: { setAlarm: async () => {} } }, env)
    for (const sub of ['x', 'y']) {
      const session = await sign({ sub, name: sub }, 'secret', 'session', 60000)
      await queue.webSocketMessage(socket(), JSON.stringify({ type: 'join', tc: 'blitz-5', session }))
    }
    expect(rooms).toHaveLength(1)
    expect(sockets.map(s => s.sent[0].room)).toEqual([sockets[0].sent[0].room, sockets[0].sent[0].room])
    expect(Object.values(rooms[0].seats).sort()).toEqual(sockets.map(s => s.sent[0].token).sort())
  })
})
