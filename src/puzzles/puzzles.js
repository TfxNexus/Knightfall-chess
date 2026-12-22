// Puzzle logic with no React in it: choosing the next puzzle, judging a move, and the streak.
import { Game } from '../engine/game.js'
import { moveToSan, moveToUci } from '../engine/san.js'
import { parseSquare } from '../engine/constants.js'
import { PUZZLES } from './data.js'

export { PUZZLES }

// Filters on offer, in menu order. 'mate' and 'material' match a puzzle's kind, the rest its tags
// (worked out by scripts/tag-puzzles.js).
const THEME_NAMES = {
  mate: 'Checkmate', material: 'Win material', fork: 'Fork', pin: 'Pin', skewer: 'Skewer',
  discovered: 'Discovered attack', hanging: 'Hanging piece', sacrifice: 'Sacrifice',
  backrank: 'Back rank', promotion: 'Promotion', quiet: 'Quiet first move',
}

export const puzzlesFor = theme =>
  (theme === 'all' ? PUZZLES : PUZZLES.filter(p => p.theme === theme || p.tags?.includes(theme)))

export const themeName = id => THEME_NAMES[id]

// Only themes that have at least one puzzle, so no choice leads nowhere.
export const themeChoices = () => Object.keys(THEME_NAMES)
  .map(id => ({ id, name: THEME_NAMES[id], count: puzzlesFor(id).length }))
  .filter(t => t.count > 0)

export const cleanTheme = raw => (Object.hasOwn(THEME_NAMES, raw) && puzzlesFor(raw).length ? raw : 'all')

// The tags of one puzzle as names, its kind first.
export const puzzleThemeNames = p => [p.theme, ...(p.tags || [])].map(themeName).filter(Boolean)

const PROMO_TYPE = { n: 2, b: 3, r: 4, q: 5 }

export const emptyPuzzleStats = () => ({ solved: {}, streak: 0, best: 0, attempts: 0, clean: 0 })

const count = n => (Number.isInteger(n) && n > 0 ? n : 0)

// Accepts whatever was in storage and always returns a well formed record.
export function cleanPuzzleStats(raw) {
  const out = emptyPuzzleStats()
  if (!raw || typeof raw !== 'object') return out
  const ids = new Set(PUZZLES.map(p => p.id))
  if (raw.solved && typeof raw.solved === 'object') for (const id of Object.keys(raw.solved)) if (ids.has(id) && raw.solved[id]) out.solved[id] = true
  out.streak = count(raw.streak)
  out.best = Math.max(count(raw.best), out.streak)
  out.attempts = count(raw.attempts)
  out.clean = count(raw.clean)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.daily)) out.daily = raw.daily // last day the daily puzzle was solved
  return out
}

// The next puzzle within a theme: the first one not solved yet (they are ordered easiest first).
// Once they have all been solved, a random one. Never the same puzzle twice in a row if there is a
// choice.
export function pickPuzzle(stats, lastId, rng = Math.random, theme = 'all') {
  const pool = puzzlesFor(cleanTheme(theme))
  const unsolved = pool.filter(p => !stats.solved[p.id] && p.id !== lastId)
  if (unsolved.length) return unsolved[0]
  const others = pool.filter(p => p.id !== lastId)
  return others[Math.floor(rng() * others.length)] || pool[0]
}

// The player's local date as YYYY-MM-DD.
export const dateKey = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-')

// Everyone gets the same puzzle on the same date, with no server. Stepping by 37 mixes the
// difficulty from day to day and visits every puzzle before repeating (while 37 does not divide
// the number of puzzles).
export function dailyPuzzle(key = dateKey()) {
  const day = Date.parse(`${key}T00:00:00Z`) / 86400000
  return PUZZLES[(day * 37) % PUZZLES.length]
}

// 'wrong', 'correct' (right move, the puzzle goes on) or 'solved'. Any move that gives checkmate
// counts, so a puzzle with a second way to mate never marks it wrong.
export function judgeMove(pos, puzzle, step, move) {
  pos.makeMove(move)
  const mate = pos.inCheck() && pos.legalMoves().length === 0
  pos.undoMove()
  if (mate) return 'solved'
  if (moveToUci(move) !== puzzle.solution[step]) return 'wrong'
  return step + 1 >= puzzle.solution.length ? 'solved' : 'correct'
}

// A stored UCI move as a move on the given position.
export function uciToMove(pos, uci) {
  return pos.findMove(parseSquare(uci.slice(0, 2)), parseSquare(uci.slice(2, 4)), PROMO_TYPE[uci[4]] || 0)
}

// The whole solution in algebraic notation, for example ['Rxd8+', 'Rxd8', 'Rxd8#'].
export function solutionSan(puzzle) {
  const g = new Game(puzzle.fen)
  const out = []
  for (const uci of puzzle.solution) {
    const m = uciToMove(g.pos, uci)
    out.push(moveToSan(g.pos, m))
    g.play(m)
  }
  return out
}

export const sideToMove = puzzle => (puzzle.fen.split(' ')[1] === 'w' ? 'White' : 'Black')

// ---- the record. Every function returns a new object. ----

// A wrong move ends the streak straight away, once per puzzle.
export const recordMistake = stats => ({ ...stats, streak: 0 })

export function recordSolved(stats, id, { clean, today = dateKey() }) {
  const streak = clean ? stats.streak + 1 : stats.streak
  return {
    ...stats,
    ...(id === dailyPuzzle(today).id && { daily: today }),
    solved: { ...stats.solved, [id]: true },
    attempts: stats.attempts + 1,
    clean: stats.clean + (clean ? 1 : 0),
    streak,
    best: Math.max(stats.best, streak),
  }
}

export const recordGaveUp = stats => ({ ...stats, attempts: stats.attempts + 1, streak: 0 })
