// Decides how long the engine may think about one move.
//
// `baseMs` is the level's own cap. With no clock (untimed games) that is the answer. With a
// clock, the engine plans for the game to last about 40 moves, adds most of the increment,
// and never spends more than a quarter of what is left on one move, so it does not flag.
export function allocateTime({ baseMs, clock, ply = 0 }) {
  if (!clock || !(clock.ms > 0)) return baseMs
  const incMs = clock.incMs || 0
  const movesLeft = Math.max(12, 40 - Math.floor(ply / 2))
  let t = clock.ms / movesLeft + incMs * 0.75
  t = Math.min(t, clock.ms * 0.25, baseMs)
  // always think for at least a blink, unless the clock is almost gone
  return Math.floor(Math.max(t, Math.min(30, clock.ms * 0.25)))
}
