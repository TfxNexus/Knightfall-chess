export function formatClock(ms) {
  const total = Math.max(0, ms)
  if (total < 20000) {
    const s = Math.floor(total / 1000)
    const tenth = Math.floor((total % 1000) / 100)
    return `0:${String(s).padStart(2, '0')}.${tenth}`
  }
  const secs = Math.ceil(total / 1000)
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

export function describeResult(result) {
  if (!result) return ''
  const reason = result.reason
  if (result.winner) {
    const who = result.winner === 'w' ? 'White' : 'Black'
    return { title: `${who} won`, detail: `by ${reason}` }
  }
  return { title: 'Draw', detail: `by ${reason}` }
}

export function resultBadge(token) {
  return token === '1-0' ? 'W' : token === '0-1' ? 'L' : 'D'
}

export { cap }
