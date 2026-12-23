// Who plays whom. Pure, so the server and the tests share it.
// A player accepts a rating gap of 100, growing by 10 for every second spent waiting.
export const range = (player, now) => 100 + 10 * Math.floor(Math.max(0, now - player.since) / 1000)

// Longest wait first; each gets the closest rating that both sides accept.
export function pairUp(players, now) {
  const waiting = [...players].sort((a, b) => a.since - b.since)
  const pairs = []
  while (waiting.length > 1) {
    const first = waiting.shift()
    const gap = p => Math.abs(p.rating - first.rating)
    const match = waiting
      .filter(p => p.tc === first.tc && p.sub !== first.sub && gap(p) <= Math.min(range(p, now), range(first, now)))
      .sort((a, b) => gap(a) - gap(b))[0]
    if (!match) continue
    waiting.splice(waiting.indexOf(match), 1)
    pairs.push([first, match])
  }
  return pairs
}
