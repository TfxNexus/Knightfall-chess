// Win, loss and draw record per computer difficulty. Pure functions only: the hook decides
// when to save, and src/storage.js is the only code that touches localStorage.
import { LEVELS } from './engine/levels.js'

const blank = () => ({ w: 0, l: 0, d: 0 })

export function emptyStats() {
  return Object.fromEntries(LEVELS.map(l => [l.id, blank()]))
}

const count = n => (Number.isInteger(n) && n > 0 ? n : 0)

// Accepts whatever was in storage and always returns a well formed record.
export function cleanStats(raw) {
  const out = emptyStats()
  if (!raw || typeof raw !== 'object') return out
  for (const l of LEVELS) {
    const r = raw[l.id]
    if (r && typeof r === 'object') out[l.id] = { w: count(r.w), l: count(r.l), d: count(r.d) }
  }
  return out
}

// 'w' (you won), 'l' (you lost) or 'd' (draw), from the human player's side.
export function outcomeFor(humanColor, result) {
  if (!result || !result.winner) return 'd'
  return result.winner === humanColor ? 'w' : 'l'
}

export function recordResult(stats, level, outcome) {
  const base = cleanStats(stats)
  if (!base[level] || !['w', 'l', 'd'].includes(outcome)) return base
  return { ...base, [level]: { ...base[level], [outcome]: base[level][outcome] + 1 } }
}

// One-off backfill for people who already have finished games saved from before stats existed.
export function statsFromArchive(archive) {
  let stats = emptyStats()
  for (const a of Array.isArray(archive) ? archive : []) {
    if (!a || a.mode !== 'computer') continue
    const humanColor = a.white === 'You' ? 'w' : a.black === 'You' ? 'b' : null
    if (!humanColor) continue
    const winner = a.result === '1-0' ? 'w' : a.result === '0-1' ? 'b' : null
    stats = recordResult(stats, a.level, outcomeFor(humanColor, { winner }))
  }
  return stats
}

export const played = r => r.w + r.l + r.d

// Wins plus half the draws, as a whole percentage. null when nothing has been played.
export function scorePercent(r) {
  const n = played(r)
  return n ? Math.round(((r.w + r.d / 2) / n) * 100) : null
}

export function totals(stats) {
  return LEVELS.reduce((t, l) => ({ w: t.w + stats[l.id].w, l: t.l + stats[l.id].l, d: t.d + stats[l.id].d }), blank())
}
