/* global WebSocketPair */
// Cloudflare Worker: one Durable Object per room relays moves and checks they are legal.
import { DurableObject } from 'cloudflare:workers'
import { act, clockView, deadline, flagFall, newRoom, takeSeat } from '../src/online/room.js'

import { displayName, handleAuth, verify } from './auth.js'

const KEEP_MS = 7 * 24 * 60 * 60 * 1000

// One object per signed-in player.
export class User extends DurableObject {
  async getName() { return (await this.ctx.storage.get('name')) || null }
  async setName(name) { await this.ctx.storage.put('name', name) }
}

export class Room extends DurableObject {
  fetch() {
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server) // lets the object sleep between moves
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws, data) {
    let msg
    try { msg = JSON.parse(data.length < 1000 ? data : '') } catch { return ws.close(1008, 'Bad message') }
    let room = (await this.ctx.storage.get('room')) || newRoom()
    let color = ws.deserializeAttachment()?.color
    if (msg?.type === 'join' && !color) {
      if (typeof msg.token !== 'string' || msg.token.length < 16) return ws.close(1008, 'Bad token')
      const seat = takeSeat(room, msg.token)
      if (!seat.color) return ws.close(4000, 'Room is full')
      // guests have no session; they play as before
      const who = msg.session && await verify(msg.session, this.env.SESSION_SECRET, 'session')
      room = flagFall({ ...seat.room, names: { ...seat.room.names, [seat.color]: who ? await displayName(this.env, who) : null } })
      color = seat.color
      ws.serializeAttachment({ color })
    } else {
      if (!color) return ws.close(1008, 'Join first')
      const result = act(room, color, msg || {})
      if (result.error) return ws.send(JSON.stringify({ type: 'error', message: result.error }))
      room = result.room
    }
    await this.save({ ...room, touched: Date.now() })
    this.broadcast(room)
  }

  async webSocketClose(ws) {
    const room = await this.ctx.storage.get('room')
    if (room) this.broadcast(room, ws)
  }

  // One alarm serves two jobs: ending a game on time, and deleting an abandoned room.
  async save(room) {
    await this.ctx.storage.put('room', room)
    await this.ctx.storage.setAlarm(deadline(room) ?? room.touched + KEEP_MS)
  }

  async alarm() {
    const room = await this.ctx.storage.get('room')
    if (!room) return
    const fallen = flagFall(room)
    if (fallen === room && Date.now() >= room.touched + KEEP_MS) return this.ctx.storage.deleteAll()
    await this.save(fallen)
    if (fallen !== room) this.broadcast(fallen)
  }

  broadcast(room, leaving) {
    const open = this.ctx.getWebSockets().filter(s => s !== leaving && s.deserializeAttachment())
    const here = new Set(open.map(s => s.deserializeAttachment().color))
    for (const s of open) {
      const { color } = s.deserializeAttachment()
      try {
        s.send(JSON.stringify({ type: 'state', color, moves: room.moves, resigned: room.resigned, flagged: room.flagged, tc: room.tc, names: room.names, ...clockView(room), opponent: here.has(color === 'w' ? 'b' : 'w') }))
      } catch { /* the socket is closing */ }
    }
  }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith('/auth/')) return handleAuth(request, env)
    const id = new URL(request.url).pathname.match(/^\/room\/([a-z0-9]{12})$/)?.[1]
    if (!id) return new Response('Not found', { status: 404 })
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
    if (!env.ALLOWED_ORIGINS.split(',').includes(request.headers.get('Origin'))) return new Response('Forbidden', { status: 403 })
    return env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(request)
  },
}
