import { DurableObject } from 'cloudflare:workers'
import { DEFAULT_POOL, POOLS } from '../src/online/rating.js'

// Storage takes at most 128 keys in one call.
const chunks = list => Array.from({ length: Math.ceil(list.length / 128) }, (_, i) => list.slice(i * 128, i * 128 + 128))

// One object holds every rated player's latest rating in each pool, under `${pool}:${account}`.
export class Leaderboard extends DurableObject {
  async update(sub, name, rating, pool = DEFAULT_POOL, provisional = false) {
    await this.migrate()
    await this.ctx.storage.put(`${pool}:${sub}`, { name, rating, provisional })
  }

  async top(pool = DEFAULT_POOL) {
    await this.migrate()
    const all = await this.ctx.storage.list({ prefix: `${pool}:` })
    // the accounts are for the server only, which swaps them for public ids
    return [...all].map(([key, p]) => ({ sub: key.slice(pool.length + 1), ...p })).sort((a, b) => b.rating - a.rating).slice(0, 20)
  }

  // Before pools, one entry per player was kept under `p:`. Each pool starts from it, as the
  // players' own ratings do, and the old entries are removed.
  async migrate() {
    const old = await this.ctx.storage.list({ prefix: 'p:' })
    if (!old.size) return
    const copies = [...old].flatMap(([key, p]) => POOLS.map(pool => [`${pool}:${key.slice(2)}`, p]))
    for (const part of chunks(copies)) await this.ctx.storage.put(Object.fromEntries(part))
    for (const part of chunks([...old.keys()])) await this.ctx.storage.delete(part)
  }
}
