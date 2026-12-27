/* global WebSocketPair */
// One Durable Object holds the queue. A waiting player is a socket with its details attached.
import { DurableObject } from 'cloudflare:workers'
import { pairUp } from '../src/online/queue.js'
import { randomId } from '../src/online/ids.js'
import { tcById, TIME_CONTROLS } from '../src/timeControls.js'
import { poolOf } from '../src/online/rating.js'
import { displayName, verify } from './auth.js'

export class Matchmaker extends DurableObject {
  fetch() {
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws, data) {
    let msg
    try { msg = JSON.parse(data.length < 1000 ? data : '') } catch { return ws.close(1008, 'Bad message') }
    if (msg?.type !== 'join' || ws.deserializeAttachment()) return ws.close(1008, 'Bad message')
    if (!TIME_CONTROLS.some(t => t.id === msg.tc) || !tcById(msg.tc).base) return ws.close(1008, 'Bad time control')
    const who = await verify(msg.session || '', this.env.SESSION_SECRET, 'session')
    if (!who) return ws.close(4001, 'Sign in first')
    // players are paired by their rating for this speed
    const rating = await this.env.USERS.get(this.env.USERS.idFromName(who.sub)).getRating(poolOf(msg.tc))
    const name = await displayName(this.env, who)
    // one place in the queue per account: the newest tab wins
    for (const [socket, player] of this.waiting()) {
      if (player.sub !== who.sub) continue
      socket.serializeAttachment({ ...player, matched: true })
      socket.close(4002, 'Searching in another tab')
    }
    ws.serializeAttachment({ sub: who.sub, name, rating, tc: msg.tc, since: Date.now() })
    await this.match()
  }

  webSocketClose(ws) {
    const player = ws.deserializeAttachment()
    if (player) ws.serializeAttachment({ ...player, matched: true })
  }

  alarm() { return this.match() }

  waiting() {
    return this.ctx.getWebSockets().map(s => [s, s.deserializeAttachment()]).filter(([, p]) => p && !p.matched)
  }

  async match() {
    const queue = this.waiting()
    const socketOf = new Map(queue.map(([s, p]) => [p.sub, s]))
    const pairs = pairUp(queue.map(([, p]) => p), Date.now())
    // taken out of the queue before any await, so nobody is paired twice
    for (const p of pairs.flat()) socketOf.get(p.sub).serializeAttachment({ ...p, matched: true })
    for (const pair of pairs) {
      const [w, b] = Math.random() < 0.5 ? pair : [pair[1], pair[0]]
      const room = randomId()
      const seats = { w: randomId() + randomId(), b: randomId() + randomId() }
      try {
        await this.env.ROOMS.get(this.env.ROOMS.idFromName(room)).setupRated({
          tc: w.tc, seats, players: { w: w.sub, b: b.sub }, names: { w: w.name, b: b.name },
        })
      } catch {
        // tell both players, so neither is left searching forever
        for (const p of pair) socketOf.get(p.sub).close(1011, 'Could not start the game')
        continue
      }
      for (const [color, p] of [['w', w], ['b', b]]) {
        try { socketOf.get(p.sub).send(JSON.stringify({ type: 'matched', room, token: seats[color] })) } catch { /* left: the game aborts */ }
      }
    }
    if (this.waiting().length > 1) await this.ctx.storage.setAlarm(Date.now() + 2000) // ranges widen with time
  }
}
