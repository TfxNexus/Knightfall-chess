// Everything a player would miss if the browser's data were cleared, as one file.
// Sign-in and online seats are secrets, so they never go in. Neither does a game in progress.
import { load, save, remove } from './storage.js'
import { cleanStats } from './stats.js'
import { cleanPuzzleStats, cleanTheme } from './puzzles/puzzles.js'
import { Game } from './engine/game.js'

const KEYS = ['archive', 'stats', 'puzzles', 'puzzleTheme', 'rush', 'settings']
const VERSION = 1
const MAX_GAMES = 200 // as many as the app keeps
const DAMAGED = 'This backup file is damaged, so nothing was changed.'

// Catches a file that was cut short or edited. It is not a security feature.
function checksum(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}

export const pack = (data, now = new Date()) =>
  JSON.stringify({ app: 'knightfall', version: VERSION, savedAt: now.toISOString(), checksum: checksum(JSON.stringify(data)), data })

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const text = v => (typeof v === 'string' ? v : '')

// One saved game with only the fields the app uses, or null if its moves cannot be replayed.
function cleanGame(raw) {
  if (!isObject(raw) || !text(raw.id) || !text(raw.pgn) || Number.isNaN(Date.parse(raw.date))) return null
  let plies
  try { plies = Game.fromPgn(raw.pgn).history.length } catch { return null }
  const { w, b } = isObject(raw.accuracy) ? raw.accuracy : {}
  return {
    id: raw.id, date: raw.date, mode: text(raw.mode), white: text(raw.white), black: text(raw.black),
    result: text(raw.result), reason: text(raw.reason), plies, pgn: raw.pgn,
    ...(Number.isInteger(raw.level) && { level: raw.level }),
    ...(Number.isFinite(w) && Number.isFinite(b) && { accuracy: raw.accuracy }),
    ...(Array.isArray(raw.mistakes) && { mistakes: raw.mistakes }),
  }
}

export function makeBackup(now = new Date()) {
  const data = {}
  for (const key of KEYS) {
    const value = load(key, null)
    if (value !== null) data[key] = value
  }
  // a game that can no longer be read must not make the whole backup useless later
  if (Array.isArray(data.archive)) data.archive = data.archive.map(cleanGame).filter(Boolean)
  return pack(data, now)
}

// { ok: true, data, savedAt, games } for a good file, or { ok: false, message }.
export function readBackup(fileText) {
  let file
  try { file = JSON.parse(fileText) } catch { return { ok: false, message: DAMAGED } }
  if (!isObject(file) || file.app !== 'knightfall') return { ok: false, message: 'This is not a Knightfall backup file.' }
  if (file.version > VERSION) return { ok: false, message: 'This backup comes from a newer version of Knightfall. Reload the page and try again.' }
  if (!isObject(file.data) || Number.isNaN(Date.parse(file.savedAt)) || file.checksum !== checksum(JSON.stringify(file.data))) return { ok: false, message: DAMAGED }
  const raw = file.data
  const data = {}
  if ('archive' in raw) {
    const games = Array.isArray(raw.archive) ? raw.archive.map(cleanGame) : [null]
    if (games.includes(null)) return { ok: false, message: DAMAGED }
    data.archive = games.slice(0, MAX_GAMES)
  }
  if ('stats' in raw) data.stats = cleanStats(raw.stats)
  if ('puzzles' in raw) data.puzzles = cleanPuzzleStats(raw.puzzles)
  if ('puzzleTheme' in raw) data.puzzleTheme = cleanTheme(raw.puzzleTheme)
  if (Number.isInteger(raw.rush) && raw.rush > 0) data.rush = raw.rush
  if (isObject(raw.settings)) data.settings = Object.fromEntries(Object.entries(raw.settings).filter(([, v]) => ['string', 'boolean', 'number'].includes(typeof v)))
  return { ok: true, data, savedAt: file.savedAt, games: data.archive?.length || 0 }
}

function write(data) {
  for (const key of KEYS) {
    if (key in data) save(key, data[key])
    else remove(key)
  }
  return KEYS.every(key => JSON.stringify(load(key, null)) === JSON.stringify(key in data ? data[key] : null))
}

// Replaces what is on this device. If it does not all fit, everything is put back and it returns false.
export function restoreBackup(data) {
  const before = {}
  for (const key of KEYS) {
    const value = load(key, null)
    if (value !== null) before[key] = value
  }
  if (write(data)) return true
  for (const key of KEYS) remove(key) // make room first
  write(before)
  return false
}
