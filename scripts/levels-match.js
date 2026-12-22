// Plays the five difficulty levels against each other and reports win rates and Elo estimates,
// so the level names are backed by data. Plain Node, no dependencies.
//
//   npm run bench:levels -- --games 8 --time-scale 0.1 --pairs 1v2,2v3 --out data/levels.json
//   npm run bench:levels -- --report data/levels.json
//
// Every move goes through the same code path the app uses (handleRequest), so the book, noise
// and blunder settings of each level are all in play. Results are merged into --out, so a long
// run can be split into several short ones.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Game } from '../src/engine/game.js'
import { LEVELS } from '../src/engine/levels.js'
import { createSearcher } from '../src/engine/search.js'
import { handleRequest } from '../src/engine/request.js'
import { BOOK_LINES } from '../src/engine/book.js'
import { WHITE } from '../src/engine/constants.js'

const PIECE_POINTS = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 }

// Material from White's point of view, in pawns.
export function material(pos) {
  let m = 0
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue }
    const p = pos.board[s]
    if (p) m += Math.sign(p) * (PIECE_POINTS[Math.abs(p)] || 0)
  }
  return m
}

// A small repeatable random number generator, so a run can be repeated with --seed.
export function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// The same level presets with every time limit scaled, so long benchmarks fit in a coffee break.
export function scaledLevels(timeScale = 1) {
  return LEVELS.map(l => ({ ...l, timeMs: Math.max(5, Math.round(l.timeMs * timeScale)) }))
}

// Plays one game. White is levelWhite and Black is levelBlack (level ids). Returns the score
// for White: 1, 0.5 or 0, plus how it ended.
export function playGame({ levelWhite, levelBlack, opening = [], maxPlies = 200, levels = LEVELS }) {
  const game = new Game()
  for (const san of opening) if (!game.playSan(san)) throw new Error(`Illegal opening move ${san}`)
  const searcher = createSearcher()
  const byId = Object.fromEntries(levels.map(l => [l.id, l]))
  let up = 0 // consecutive plies with a decisive material lead, to end hopeless games early
  let upSide = 0
  while (!game.result && game.history.length < maxPlies) {
    const id = game.turn === WHITE ? levelWhite : levelBlack
    const r = handleRequest(searcher, { type: 'best', startFen: game.startFen, moves: game.history.map(h => h.uci), level: id, levels: byId })
    if (!r.move) break
    const m = game.pos.findMove(r.move.from, r.move.to, r.move.promo)
    if (!m) throw new Error('Engine returned an illegal move')
    game.play(m)
    const lead = material(game.pos)
    const side = Math.abs(lead) >= 9 ? Math.sign(lead) : 0
    if (side && side === upSide) up++; else { up = side ? 1 : 0; upSide = side }
    if (up >= 12 && !game.result) return { score: upSide > 0 ? 1 : 0, how: 'adjudicated', plies: game.history.length }
  }
  if (game.result) {
    const score = game.result.winner === 'w' ? 1 : game.result.winner === 'b' ? 0 : 0.5
    return { score, how: game.result.reason, plies: game.history.length }
  }
  const lead = material(game.pos)
  return { score: Math.abs(lead) >= 5 ? (lead > 0 ? 1 : 0) : 0.5, how: 'adjudicated', plies: game.history.length }
}

// Each opening is the first few moves of a book line, so the games differ from each other.
// Many book lines share their first moves, so repeats are dropped to keep the variety up.
export function openingFor(index, plies = 4) {
  const seen = new Set()
  const openings = []
  for (const line of BOOK_LINES) {
    const moves = line.split(' ').slice(0, plies)
    if (!seen.has(moves.join(' '))) { seen.add(moves.join(' ')); openings.push(moves) }
  }
  return openings[index % openings.length]
}

// Plays `games` games between two levels, swapping colours every game. Returns the score of
// the stronger (higher id) level: { a, b, games, wins, draws, losses } from `b`'s side.
export function playPair(a, b, games, { levels, maxPlies, seedOffset = 0 } = {}) {
  const out = { a, b, games: 0, wins: 0, draws: 0, losses: 0 }
  for (let i = 0; i < games; i++) {
    const bIsWhite = i % 2 === 0
    const opening = openingFor(Math.floor((i + seedOffset) / 2) * 7 + a + b)
    const r = playGame({ levelWhite: bIsWhite ? b : a, levelBlack: bIsWhite ? a : b, opening, maxPlies, levels })
    const bScore = bIsWhite ? r.score : 1 - r.score
    out.games++
    if (bScore === 1) out.wins++; else if (bScore === 0) out.losses++; else out.draws++
  }
  return out
}

export const pairScore = r => (r.wins + r.draws / 2) / r.games

// Elo difference for an expected score, kept finite when one side wins everything.
export function eloFromScore(score, games = 20) {
  const s = Math.min(Math.max(score, 0.5 / games), 1 - 0.5 / games)
  return -400 * Math.log10(1 / s - 1)
}

// Fits one Elo rating per level to all the pairings, with the weakest level fixed at 0.
// `results` is a list of { a, b, games, wins, draws, losses } where b is the higher level.
export function fitElo(results, ids = LEVELS.map(l => l.id)) {
  const elo = Object.fromEntries(ids.map(id => [id, 0]))
  const expected = (x, y) => 1 / (1 + 10 ** ((y - x) / 400))
  for (let round = 0; round < 400; round++) {
    for (const id of ids) {
      let actual = 0, predicted = 0, n = 0
      for (const r of results) {
        if (r.a !== id && r.b !== id) continue
        const mine = r.b === id
        const own = mine ? r.b : r.a, other = mine ? r.a : r.b
        const score = (mine ? r.wins + r.draws / 2 : r.losses + r.draws / 2)
        actual += score
        predicted += r.games * expected(elo[own], elo[other])
        n += r.games
      }
      if (n) elo[id] += 8 * (actual - predicted) / Math.sqrt(n)
    }
  }
  const base = elo[ids[0]]
  return Object.fromEntries(ids.map(id => [id, Math.round(elo[id] - base)]))
}

export function formatReport(results, levels = LEVELS) {
  const name = id => levels.find(l => l.id === id).name
  const lines = ['Head to head (score of the higher level):', '']
  for (const r of [...results].sort((x, y) => x.a - y.a || x.b - y.b)) {
    lines.push(`  ${name(r.b).padEnd(9)} vs ${name(r.a).padEnd(9)} ${String(r.wins).padStart(3)}W ${String(r.draws).padStart(3)}D ${String(r.losses).padStart(3)}L  ${Math.round(pairScore(r) * 100)}% over ${r.games} games${r.timeScale ? `, time x${r.timeScale}` : ''}`)
  }
  const elo = fitElo(results, levels.map(l => l.id))
  lines.push('', 'Estimated strength (Elo, Beginner = 0):', '')
  const seen = new Set(results.flatMap(r => [r.a, r.b]))
  for (const l of levels) lines.push(`  ${l.name.padEnd(9)} ${seen.has(l.id) ? String(elo[l.id]).padStart(5) : '  n/a'}`)
  return lines.join('\n')
}

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const key = argv[i].slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) args[key] = true
    else { args[key] = next; i++ }
  }
  return args
}

function allPairs(ids) {
  const out = []
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push([ids[i], ids[j]])
  return out
}

function load(path) {
  return path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { results: [] }
}

// Adds a pairing to the saved results. Games are only added together when they were played at
// the same time scale, because a result at a different scale is a different measurement.
function merge(results, add) {
  const out = results.filter(r => !(r.a === add.a && r.b === add.b))
  const old = results.find(r => r.a === add.a && r.b === add.b && r.timeScale === add.timeScale)
  out.push(old ? { a: add.a, b: add.b, games: old.games + add.games, wins: old.wins + add.wins, draws: old.draws + add.draws, losses: old.losses + add.losses, timeScale: add.timeScale } : add)
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.report) {
    console.log(formatReport(load(args.report).results))
    return
  }
  const games = Number(args.games || 6)
  const timeScale = Number(args['time-scale'] || 0.1)
  const levels = scaledLevels(timeScale)
  const ids = LEVELS.map(l => l.id)
  const pairs = args.pairs ? String(args.pairs).split(',').map(p => p.split('v').map(Number)) : allPairs(ids)
  if (args.seed) Math.random = seededRandom(Number(args.seed))
  let data = load(args.out)
  for (const [a, b] of pairs) {
    const t0 = Date.now()
    // carry on through the openings, so a run split into pieces does not replay the same ones
    const played = data.results.find(r => r.a === Math.min(a, b) && r.b === Math.max(a, b) && r.timeScale === timeScale)
    const r = { ...playPair(Math.min(a, b), Math.max(a, b), games, { levels, seedOffset: played ? played.games : 0 }), timeScale }
    data.results = merge(data.results, r)
    console.log(`${levels[b - 1].name} vs ${levels[a - 1].name}: ${r.wins}W ${r.draws}D ${r.losses}L (${((Date.now() - t0) / 1000).toFixed(0)}s)`)
    if (args.out) {
      mkdirSync(dirname(args.out), { recursive: true })
      writeFileSync(args.out, JSON.stringify(data, null, 2) + '\n')
    }
  }
  console.log('\n' + formatReport(data.results))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
