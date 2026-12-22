// Works out the theme tags stored in src/puzzles/data.js. A tactic is only tagged when the
// engine's own continuation profits from it, so a shape that merely happens to be on the board
// is left out. Some puzzles get no tag, which is better than a wrong one.
//
//   node scripts/tag-puzzles.js          rewrite the tags in data.js
//
// A test runs detectTags on every puzzle and compares the result with the stored tags.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Position } from '../src/engine/position.js'
import { Searcher } from '../src/engine/search.js'
import { VALUE } from '../src/engine/evaluate.js'
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, F_CAPTURE, F_PROMO, onBoard, sqRank } from '../src/engine/constants.js'
import { uciToMove } from '../src/puzzles/puzzles.js'

const LINES = [-16, -1, 1, 16]
const DIAGONALS = [-17, -15, 15, 17]
const STEPS = { [KNIGHT]: [-33, -31, -18, -14, 14, 18, 31, 33], [KING]: [...LINES, ...DIAGONALS] }
const dirsOf = type => (type === ROOK ? LINES : type === BISHOP ? DIAGONALS : type === QUEEN ? [...LINES, ...DIAGONALS] : [])
const worth = p => (Math.abs(p) === KING ? 10000 : VALUE[Math.abs(p)])

// The first two pieces met when walking from `from` in direction `d`.
function ray(board, from, d) {
  const hit = []
  for (let t = from + d; onBoard(t) && hit.length < 2; t += d) if (board[t]) hit.push(t)
  return hit
}

// Squares holding an enemy piece that the piece on `from` attacks.
function targets(board, from) {
  const p = board[from]
  const type = Math.abs(p)
  const side = Math.sign(p)
  let squares = []
  if (type === PAWN) squares = [from + side * 16 - 1, from + side * 16 + 1].filter(onBoard)
  else if (STEPS[type]) squares = STEPS[type].map(d => from + d).filter(onBoard)
  else squares = dirsOf(type).map(d => ray(board, from, d)[0]).filter(t => t !== undefined)
  return squares.filter(t => board[t] * side < 0)
}

// The engine's best reply and then our best move after it.
function followUp(pos) {
  const searcher = new Searcher()
  const reply = searcher.think(pos, { maxDepth: 6, timeMs: Infinity }).move
  if (!reply) return null
  pos.makeMove(pos.findMove(reply.from, reply.to, reply.promo))
  const next = searcher.think(pos, { maxDepth: 6, timeMs: Infinity }).move
  const out = next && { from: next.from, to: next.to, promo: next.promo }
  pos.undoMove()
  return out
}

function materialTags(puzzle) {
  const pos = new Position(puzzle.fen)
  const key = uciToMove(pos, puzzle.solution[0])
  const us = pos.turn
  const before = pos.board.slice()
  const tags = []
  pos.makeMove(key)
  const board = pos.board
  const next = followUp(pos)
  const captures = (from, to) => !!next && next.from === from && next.to === to

  // an undefended piece was simply taken
  if (key.flags & F_CAPTURE && Math.abs(key.captured) !== PAWN && !pos.isAttacked(key.to, -us)) tags.push('hanging')

  if (key.flags & F_PROMO || (next && next.promo)) tags.push('promotion')

  const moved = board[key.to]
  const hit = targets(board, key.to).filter(t =>
    Math.abs(board[t]) === KING || worth(board[t]) > worth(moved) || (Math.abs(board[t]) !== PAWN && !pos.isAttacked(t, -us)))
  if (hit.length >= 2 && next && next.from === key.to && hit.includes(next.to)) tags.push('fork')

  // pins, skewers and uncovered attacks all run along the line of a bishop, rook or queen
  for (let s = 0; s < 128; s++) {
    if (!onBoard(s) || board[s] * us <= 0) continue
    for (const d of dirsOf(Math.abs(board[s]))) {
      const [a, b] = ray(board, s, d)
      if (a === undefined || board[a] * us > 0) continue
      // only lines that this move created
      const old = ray(before, s === key.to ? key.from : s, d)
      if (s !== key.to && old[0] === a) continue
      if (s !== key.to && (Math.abs(board[a]) === KING || captures(s, a))) tags.push('discovered')
      if (b === undefined || board[b] * us > 0) continue
      const front = worth(board[a])
      const back = worth(board[b])
      if (back > front && Math.abs(board[a]) !== PAWN && next && next.to === a) tags.push('pin')
      if (front > back && Math.abs(board[b]) !== PAWN && next && next.to === b) tags.push('skewer')
    }
  }
  return tags
}

function mateTags(puzzle) {
  const pos = new Position(puzzle.fen)
  const us = pos.turn
  const tags = []
  puzzle.solution.forEach((uci, i) => {
    const m = uciToMove(pos, uci)
    if (m.flags & F_PROMO) tags.push('promotion')
    pos.makeMove(m)
    if (i % 2) return
    if (i === 0 && !pos.inCheck()) tags.push('quiet')
    // a piece is offered: it can legally be taken, for less than it is worth or with no recapture
    const given = m.captured ? worth(m.captured) : 0
    const offered = Math.abs(m.piece) !== PAWN && pos.legalMoves().some(r => r.to === m.to &&
      worth(m.piece) > given && (worth(r.piece) < worth(m.piece) || !pos.isAttacked(m.to, us)))
    if (offered) tags.push('sacrifice')
  })
  // back rank: a rook or queen mates along the home rank and the king's own men block the way out
  const king = pos.kings[us === 1 ? 1 : 0]
  const home = us === 1 ? 7 : 0
  if (sqRank(king) === home) {
    const onRank = [-1, 1].some(d => {
      const t = ray(pos.board, king, d)[0]
      return t !== undefined && pos.board[t] * us > 0 && (Math.abs(pos.board[t]) === ROOK || Math.abs(pos.board[t]) === QUEEN)
    })
    const ahead = us === 1 ? -16 : 16
    const escapes = [ahead - 1, ahead, ahead + 1].map(d => king + d).filter(onBoard)
    if (onRank && escapes.every(t => pos.board[t] * us < 0)) tags.push('backrank')
  }
  return tags
}

export function detectTags(puzzle) {
  const tags = puzzle.theme === 'mate' ? mateTags(puzzle) : materialTags(puzzle)
  return [...new Set(tags)].sort()
}

async function main() {
  const file = new URL('../src/puzzles/data.js', import.meta.url)
  const { PUZZLES } = await import(file)
  const byId = new Map(PUZZLES.map(p => [p.id, detectTags(p)]))
  const out = readFileSync(file, 'utf8').replace(/(\{ id: '(p\d+)'.*?solution: \[[^\]]*\])(, tags: \[[^\]]*\])?( \},)/g,
    (_, head, id, _old, tail) => `${head}, tags: [${byId.get(id).map(t => `'${t}'`).join(', ')}]${tail}`)
  writeFileSync(file, out)
  const counts = {}
  for (const tags of byId.values()) for (const t of tags.length ? tags : ['(none)']) counts[t] = (counts[t] || 0) + 1
  console.log(counts)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
