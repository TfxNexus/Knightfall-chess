// Computer difficulty presets. `noise` is random centipawn jitter so weaker levels blunder naturally.
// `book` lets a level play its opening moves from the built-in book instead of searching.
export const LEVELS = [
  { id: 1, name: 'Beginner', blurb: 'Plays quickly and often misses tactics', maxDepth: 1, timeMs: 150, noise: 180, blunder: 0.25 },
  { id: 2, name: 'Casual', blurb: 'Sees simple threats two moves ahead', maxDepth: 2, timeMs: 300, noise: 90, blunder: 0.08 },
  { id: 3, name: 'Club', blurb: 'Solid tactics and sensible structure', maxDepth: 3, timeMs: 700, noise: 30, blunder: 0, book: true },
  { id: 4, name: 'Strong', blurb: 'Calculates deeply and rarely slips', maxDepth: 5, timeMs: 1000, noise: 0, blunder: 0, book: true },
  { id: 5, name: 'Master', blurb: 'Full strength search, takes its time', maxDepth: 12, timeMs: 3500, noise: 0, blunder: 0, book: true },
]
export const levelById = id => LEVELS.find(l => l.id === id) || LEVELS[2]
