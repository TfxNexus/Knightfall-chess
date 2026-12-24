// Review accuracy kept with saved games, and the trend drawn from it. Pure.
import { Game } from './engine/game.js'

const keyOf = pgn => {
  try {
    const g = Game.fromPgn(pgn)
    return `${g.startFen}|${g.history.map(h => h.uci).join(' ')}`
  } catch {
    return null
  }
}

// Every saved copy of the reviewed game gets its accuracy. The same list comes back if none match.
export function attachAccuracy(archive, key, accuracy, mistakes = []) {
  const plies = key.split('|')[1].split(' ').length
  let changed = false
  const next = archive.map(a => {
    if (a.plies !== plies || keyOf(a.pgn) !== key) return a
    changed = true
    return { ...a, accuracy, mistakes }
  })
  return changed ? next : archive
}

// Your accuracy in reviewed games, oldest first. Pass and play has no single "you".
export function accuracyTrend(archive) {
  return archive.flatMap(a => {
    const side = a.white === 'You' ? 'w' : a.black === 'You' ? 'b' : null
    const value = side && a.accuracy?.[side]
    return Number.isFinite(value) && value >= 0 && value <= 100 ? [Math.round(value)] : []
  }).reverse()
}
