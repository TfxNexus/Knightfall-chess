// Computer difficulty presets. `noise` is random centipawn jitter so weaker levels blunder naturally.
export const LEVELS = [
  { id: 1, name: 'Beginner', blurb: 'Plays quickly and often misses tactics', maxDepth: 1, timeMs: 150, noise: 180, blunder: 0.25 },
  { id: 2, name: 'Casual', blurb: 'Sees simple threats two moves ahead', maxDepth: 2, timeMs: 300, noise: 90, blunder: 0.08 },
  { id: 3, name: 'Club', blurb: 'Solid tactics and sensible structure', maxDepth: 3, timeMs: 700, noise: 30, blunder: 0 },
  { id: 4, name: 'Strong', blurb: 'Calculates deeply and rarely slips', maxDepth: 6, timeMs: 1500, noise: 0, blunder: 0 },
  { id: 5, name: 'Master', blurb: 'Full strength search, takes its time', maxDepth: 9, timeMs: 3500, noise: 0, blunder: 0 },
]
export const levelById = id => LEVELS.find(l => l.id === id) || LEVELS[2]
