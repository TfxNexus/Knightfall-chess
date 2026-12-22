// Plays the engine in src/engine against an older copy of it, to check that a search or
// evaluation change is not a regression. Both sides get the same time per move.
//
//   git show <old-commit>:src/engine/evaluate.js   (or copy the old src/engine folder somewhere)
//   node scripts/eval-match.js --base /path/to/old/engine --pairs 30 --seed 1 --out result.json
//
// --start endgame begins from balanced pawn endings instead of openings.
// Each pair is one opening played twice with colours swapped. Results are added to --out.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Game } from '../src/engine/game.js'
import { createSearcher } from '../src/engine/search.js'
import { WHITE } from '../src/engine/constants.js'
import { material, openingFor, seededRandom, eloFromScore } from './levels-match.js'

// A book start plus a few random moves that keep the game balanced, so games do not repeat.
function makeOpening(index, rng) {
  const judge = createSearcher()
  for (;;) {
    const game = new Game()
    for (const san of openingFor(index)) game.playSan(san)
    for (let i = 0; i < 4; i++) {
      const moves = game.legalMoves()
      game.play(moves[Math.floor(rng() * moves.length)])
    }
    if (game.result) continue
    if (Math.abs(judge.think(game.pos, { maxDepth: 4, timeMs: Infinity }).score) <= 60) return game.history.map(h => h.san)
  }
}

// Kings, three pawns each and maybe one matching piece, on random squares.
function makeEndgame(rng) {
  const judge = createSearcher()
  for (;;) {
    const board = Array(64).fill('')
    const put = (piece, from, to) => {
      let s
      do s = from + Math.floor(rng() * (to - from)); while (board[s])
      board[s] = piece
    }
    const extra = ['', 'r', 'n', 'b'][Math.floor(rng() * 4)]
    put('K', 32, 64); put('k', 0, 32)
    for (let i = 0; i < 3; i++) { put('P', 24, 56); put('p', 8, 40) }
    if (extra) { put(extra.toUpperCase(), 32, 64); put(extra, 0, 32) }
    const rows = Array.from({ length: 8 }, (_, r) => board.slice(r * 8, r * 8 + 8).map(c => c || '1').join('').replace(/1+/g, m => m.length))
    const fen = `${rows.join('/')} w - - 0 1`
    let game
    try { game = new Game(fen) } catch { continue } // Black would already be in check
    if (game.result || game.pos.inCheck()) continue
    if (Math.abs(judge.think(game.pos, { maxDepth: 6, timeMs: Infinity }).score) <= 100) return fen
  }
}

// Score for the engine under test: 1, 0.5 or 0.
function play({ fen, moves }, mineIsWhite, engines, timeMs) {
  const game = new Game(fen)
  for (const san of moves) game.playSan(san)
  const searchers = engines.map(make => make())
  let lead = 0, up = 0
  while (!game.result && game.history.length < 200) {
    const mine = (game.turn === WHITE) === mineIsWhite
    const r = searchers[mine ? 0 : 1].think(game.pos, { maxDepth: 20, timeMs })
    game.play(game.pos.findMove(r.move.from, r.move.to, r.move.promo))
    const m = material(game.pos)
    const side = Math.abs(m) >= 9 ? Math.sign(m) : 0
    up = side && side === lead ? up + 1 : side ? 1 : 0
    lead = side
    if (up >= 12) break
  }
  const winner = game.result ? game.result.winner : up >= 12 ? (lead > 0 ? 'w' : 'b') : null
  if (!winner) return 0.5
  return (winner === 'w') === mineIsWhite ? 1 : 0
}

async function main() {
  const args = {}
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i += 2) args[argv[i].slice(2)] = argv[i + 1]
  if (!args.base) throw new Error('Give the old engine folder with --base')
  const base = await import(pathToFileURL(resolve(args.base, 'search.js')))
  const seed = Number(args.seed || 1)
  const rng = seededRandom(seed)
  const total = args.out && existsSync(args.out) ? JSON.parse(readFileSync(args.out, 'utf8')) : { wins: 0, draws: 0, losses: 0 }
  const deadline = Date.now() + Number(args.seconds || 280) * 1000
  for (let p = 0; p < Number(args.pairs || 20) && Date.now() < deadline; p++) {
    const opening = args.start === 'endgame' ? { fen: makeEndgame(rng), moves: [] } : { moves: makeOpening(seed * 7 + p, rng) }
    for (const white of [true, false]) {
      const s = play(opening, white, [createSearcher, base.createSearcher], Number(args['time-ms'] || 40))
      total[s === 1 ? 'wins' : s === 0 ? 'losses' : 'draws']++
    }
    if (args.out) writeFileSync(args.out, JSON.stringify(total) + '\n')
  }
  const games = total.wins + total.draws + total.losses
  const score = (total.wins + total.draws / 2) / games
  console.log(`${total.wins}W ${total.draws}D ${total.losses}L of ${games}: ${(score * 100).toFixed(1)}%, about ${Math.round(eloFromScore(score, games))} Elo`)
}

await main()
