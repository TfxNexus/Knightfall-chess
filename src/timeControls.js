// Shared by the app and the online server, so it has no React in it.
export const TIME_CONTROLS = [
  { id: 'bullet-1', label: '1 min', base: 60, inc: 0, group: 'Bullet' },
  { id: 'bullet-1-1', label: '1 | 1', base: 60, inc: 1, group: 'Bullet' },
  { id: 'blitz-3', label: '3 min', base: 180, inc: 0, group: 'Blitz' },
  { id: 'blitz-3-2', label: '3 | 2', base: 180, inc: 2, group: 'Blitz' },
  { id: 'blitz-5', label: '5 min', base: 300, inc: 0, group: 'Blitz' },
  { id: 'rapid-10', label: '10 min', base: 600, inc: 0, group: 'Rapid' },
  { id: 'rapid-15-10', label: '15 | 10', base: 900, inc: 10, group: 'Rapid' },
  { id: 'rapid-30', label: '30 min', base: 1800, inc: 0, group: 'Rapid' },
  { id: 'none', label: 'No limit', base: 0, inc: 0, group: 'Untimed' },
]
export const tcById = id => TIME_CONTROLS.find(t => t.id === id) || TIME_CONTROLS[8]
