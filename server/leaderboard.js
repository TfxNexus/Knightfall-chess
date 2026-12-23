import { DurableObject } from 'cloudflare:workers'

// One object holds every rated player's latest rating.
export class Leaderboard extends DurableObject {
  async update(sub, name, rating) { await this.ctx.storage.put(`p:${sub}`, { name, rating }) }
  async top() {
    const all = await this.ctx.storage.list({ prefix: 'p:' })
    // the accounts are for the server only, which swaps them for public ids
    return [...all].map(([key, p]) => ({ sub: key.slice(2), ...p })).sort((a, b) => b.rating - a.rating).slice(0, 20)
  }
}
