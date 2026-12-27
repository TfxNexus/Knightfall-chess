/* global WebSocketPair */
// Cloudflare Worker: one Durable Object per room relays moves and checks they are legal.
import { DurableObject } from 'cloudflare:workers'
import { act, arm, clockView, deadline, flagFall, newRoom, replay, takeSeat, CLAIM_MS } from '../src/online/room.js'
import { DEFAULT_POOL, POOLS, mainPool, migrateRatings, poolOf, provisional, ratingChange, whiteScore } from '../src/online/rating.js'

import { displayName, handleAuth, verify } from './auth.js'
export { Matchmaker } from './matchmaker.js'
export { Leaderboard } from './leaderboard.js'

const KEEP_MS = 7 * 24 * 60 * 60 * 1000

// One object per signed-in player.
export class User extends DurableObject {
  async getName() { return (await this.ctx.storage.get('name')) || null }
  async setName(name) { await this.ctx.storage.put('name', name) }
  // One rating per pool. The first read after pools arrived seeds them from the old single rating.
  async getRatings() {
    const stored = await this.ctx.storage.get('ratings')
    if (stored && POOLS.every(p => stored[p])) return stored
    const ratings = migrateRatings(stored, await this.ctx.storage.get('rating'), (await this.getGames()).filter(g => g.rated).length)
    await this.ctx.storage.put('ratings', ratings)
    return ratings
  }
  async getPool(pool = DEFAULT_POOL) { return (await this.getRatings())[pool] }
  async getRating(pool = DEFAULT_POOL) { return (await this.getPool(pool)).rating }

  async getGames() { return (await this.ctx.storage.get('games')) || [] }
  async addGame(entry) {
    const games = await this.getGames()
    if (games.some(g => g.id === entry.id)) return
    const totals = (await this.ctx.storage.get('totals')) || { w: 0, l: 0, d: 0 }
    const key = entry.score === 1 ? 'w' : entry.score === 0 ? 'l' : 'd'
    await this.ctx.storage.put({ games: [entry, ...games].slice(0, 50), totals: { ...totals, [key]: totals[key] + 1 } })
  }

  // Remembers what the sign-in provider says, which is the starting name and picture.
  async seen({ name, picture }) {
    const old = await this.ctx.storage.get('base')
    await this.ctx.storage.put('base', { name, picture: picture || old?.picture || null, since: old?.since || Date.now() })
    return this.getProfile()
  }
  async setPicture(picture) {
    if (picture) await this.ctx.storage.put('picture', picture)
    else await this.ctx.storage.delete('picture')
  }
  async getProfile() {
    const base = await this.ctx.storage.get('base')
    if (!base) return null
    const games = await this.getGames()
    return {
      name: (await this.getName()) || base.name, picture: (await this.ctx.storage.get('picture')) || base.picture,
      custom: !!(await this.ctx.storage.get('picture')), since: base.since, ...(await this.ratingView()),
      totals: (await this.ctx.storage.get('totals')) || { w: 0, l: 0, d: 0 }, games,
    }
  }

  // Every pool's rating, and the one to show where only one fits.
  async ratingView() {
    const ratings = await this.getRatings()
    const pool = mainPool(ratings)
    return { rating: ratings[pool].rating, pool, ratings }
  }

  // Only rooms call this; no web request reaches it. A game counts once, however often it is sent.
  async record(game, delta, pool = DEFAULT_POOL) {
    if (await this.ctx.storage.get(`game:${game}`) !== undefined) return
    const ratings = await this.getRatings()
    const now = { rating: ratings[pool].rating + delta, games: ratings[pool].games + 1 }
    await this.ctx.storage.put({ ratings: { ...ratings, [pool]: now }, [`game:${game}`]: delta })
  }
}

export class Room extends DurableObject {
  fetch() {
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server) // lets the object sleep between moves
    return new Response(null, { status: 101, webSocket: client })
  }

  // Only the matchmaker calls this. It is the one way a room becomes rated.
  async setupRated(details) {
    const room = arm({ ...newRoom(details.tc), ...details, rated: true, touched: Date.now() })
    await this.save(room)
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
      // who is rated is fixed once the first move is made
      const players = seat.room.moves.length ? seat.room.players : { ...seat.room.players, [seat.color]: who ? who.sub : null }
      // a matched game already knows its two players
      room = seat.room.rated ? flagFall(seat.room) : flagFall(arm({ ...seat.room, players, names: { ...seat.room.names, [seat.color]: who ? await displayName(this.env, who) : null } }))
      if (who) await this.env.USERS.get(this.env.USERS.idFromName(who.sub)).seen?.({ name: who.name, picture: who.picture })
      color = seat.color
      if (room.away) room = { ...room, away: { ...room.away, [color]: null } }
      ws.serializeAttachment({ color })
    } else {
      if (!color) return ws.close(1008, 'Join first')
      const result = act(room, color, msg || {})
      if (result.error) return ws.send(JSON.stringify({ type: 'error', message: result.error }))
      if (result.room.round !== room.round) {
        // a rematch swaps the colours of the open connections too
        for (const s of this.ctx.getWebSockets()) {
          const seat = s.deserializeAttachment()
          if (seat) s.serializeAttachment({ color: seat.color === 'w' ? 'b' : 'w' })
        }
      }
      room = result.room
    }
    room = await this.save({ ...room, touched: Date.now() })
    this.broadcast(room)
  }

  async webSocketClose(ws) {
    let room = await this.ctx.storage.get('room')
    if (!room) return
    const color = ws.deserializeAttachment()?.color
    if (color && !this.ctx.getWebSockets().some(s => s !== ws && s.deserializeAttachment()?.color === color)) {
      room = { ...room, away: { ...room.away, [color]: Date.now() } }
      await this.ctx.storage.put('room', room)
    }
    this.broadcast(room, ws)
  }

  // One alarm serves two jobs: ending a game on time, and deleting an abandoned room.
  async save(room) {
    await this.ctx.storage.put('room', room)
    await this.ctx.storage.setAlarm(deadline(room) ?? room.touched + KEEP_MS)
    if (!room.players) return room
    // the error is caught inside: one thrown out of blockConcurrencyWhile resets the whole object
    const settled = await this.ctx.blockConcurrencyWhile(() => this.settle().catch(() => null))
    if (settled) return settled
    await this.ctx.storage.setAlarm(Date.now() + 30 * 1000) // try again shortly
    return room
  }

  // Records a finished game once, and rates it if the matchmaker made the room. The rating change is
  // stored before it is sent, so a retry sends the same one. No message can set `rated`.
  async settle() {
    let room = await this.ctx.storage.get('room')
    const { w, b } = room.players || {}
    const score = whiteScore(room)
    if (score === null || room.recorded || w === b) return room
    const user = sub => this.env.USERS.get(this.env.USERS.idFromName(sub))
    const rated = !!(room.rated && w && b)
    const pool = room.rating?.pool || poolOf(room.tc) || DEFAULT_POOL
    if (rated && !room.rating) {
      // each side moves by its own K, so a new player's game swings more for them only
      const before = { w: await user(w).getPool(pool), b: await user(b).getPool(pool) }
      const side = (me, them, s) => {
        const delta = ratingChange(me.rating, them.rating, s, me.games)
        return { delta, now: me.rating + delta, provisional: provisional(me.games + 1) }
      }
      room = { ...room, rating: { pool, w: side(before.w, before.b, score), b: side(before.b, before.w, 1 - score) } }
      await this.ctx.storage.put('room', room)
    }
    const id = `${this.ctx.id}:${room.round || 0}`
    const reason = room.abandoned ? 'abandoned' : room.resigned ? 'resign' : room.drawn ? 'agreement' : room.flagged ? 'timeout' : replay(room.moves).result?.reason
    for (const [color, sub, other] of [['w', w, 'b'], ['b', b, 'w']]) {
      if (!sub) continue
      const delta = rated ? room.rating[color].delta : 0
      if (rated) {
        await user(sub).record(id, delta, pool)
        const board = this.env.LEADERBOARD.get(this.env.LEADERBOARD.idFromName('main'))
        const now = await user(sub).getPool(pool)
        await board.update(sub, room.names?.[color] || 'Player', now.rating, pool, provisional(now.games))
      }
      await user(sub).addGame({ id, at: Date.now(), opponent: room.names?.[other] || 'Guest', opponentId: room.players[other] ? this.env.USERS.idFromName(room.players[other]).toString() : null, score: color === 'w' ? score : 1 - score, rated, delta, pool: rated ? pool : null, moves: room.moves, color, reason })
    }
    room = { ...room, recorded: true }
    await this.ctx.storage.put('room', room)
    return room
  }

  async alarm() {
    const room = await this.ctx.storage.get('room')
    if (!room) return
    const fallen = flagFall(room)
    if (fallen === room && Date.now() >= room.touched + KEEP_MS) return this.ctx.storage.deleteAll()
    this.broadcast(await this.save(fallen))
  }

  broadcast(room, leaving) {
    const open = this.ctx.getWebSockets().filter(s => s !== leaving && s.deserializeAttachment())
    const here = new Set(open.map(s => s.deserializeAttachment().color))
    const id = sub => (sub ? this.env.USERS.idFromName(sub).toString() : null)
    const ids = { w: id(room.players?.w), b: id(room.players?.b) }
    for (const s of open) {
      const { color } = s.deserializeAttachment()
      const gone = room.away?.[color === 'w' ? 'b' : 'w']
      const claimIn = gone && !here.has(color === 'w' ? 'b' : 'w') ? Math.max(0, CLAIM_MS - (Date.now() - gone)) : null
      try {
        s.send(JSON.stringify({ type: 'state', claimIn, abandoned: room.abandoned, color, moves: room.moves, resigned: room.resigned, flagged: room.flagged, aborted: room.aborted, rated: room.rated, ids, drawn: room.drawn, drawOffer: room.drawOffer, rematch: room.rematch, round: room.round || 0, seated: !!(room.seats.w && room.seats.b), rating: room.rating, tc: room.tc, names: room.names, ...clockView(room), opponent: here.has(color === 'w' ? 'b' : 'w') }))
      } catch { /* the socket is closing */ }
    }
  }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith('/auth/')) return handleAuth(request, env)
    const queue = new URL(request.url).pathname === '/queue'
    const id = queue ? 'main' : new URL(request.url).pathname.match(/^\/room\/([a-z0-9]{12})$/)?.[1]
    if (!id) return new Response('Not found', { status: 404 })
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
    if (!env.ALLOWED_ORIGINS.split(',').includes(request.headers.get('Origin'))) return new Response('Forbidden', { status: 403 })
    const space = queue ? env.QUEUE : env.ROOMS
    return space.get(space.idFromName(id)).fetch(request)
  },
}
