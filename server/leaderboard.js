import { DurableObject } from 'cloudflare:workers'

// One object holds every rated player's latest rating.
export class Leaderboard extends DurableObject {
  async update(sub, name, rating) { await this.ctx.storage.put(`p:${sub}`, { name, rating }) }
  async top() {
    const all = await this.ctx.storage.list({ prefix: 'p:' })
    return [...all.values()].sort((a, b) => b.rating - a.rating).slice(0, 20) // account ids stay on the server
  }
}
