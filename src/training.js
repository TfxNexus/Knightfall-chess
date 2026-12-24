// The pure parts of the Train page.
import { Game } from './engine/game.js'
import { OPENINGS } from './engine/openings.js'
import { moveToUci, sanToMove } from './engine/san.js'
import { judgeMove, uciToMove } from './puzzles/puzzles.js'

export const RUSH_SECONDS = 180

// Lines long enough to be worth drilling, as moves a drill can play.
export function openingDrills() {
  return OPENINGS.filter(([, , line]) => line.split(' ').length >= 4).map(([eco, name, line]) => {
    const g = new Game()
    const solution = line.split(' ').map(san => {
      const m = sanToMove(g.pos, san)
      const uci = moveToUci(m)
      g.play(m)
      return uci
    })
    return { id: `${eco} ${name}`, name: `${eco} ${name}`, fen: new Game().fen, solution, exact: true }
  })
}

// Your mistakes and blunders from reviewed games. Saved data is checked before it is used.
export function mistakeDrills(archive) {
  return archive.flatMap(a => {
    const side = a.white === 'You' ? 'w' : a.black === 'You' ? 'b' : null
    return (Array.isArray(a.mistakes) ? a.mistakes : []).filter(m => {
      if (side && m?.side !== side) return false
      try {
        return !!uciToMove(new Game(m.fen).pos, m.uci)
      } catch {
        return false
      }
    }).map((m, i) => ({ id: `${a.id}-${i}`, name: `You played ${m.san}. Find the better move.`, fen: m.fen, solution: [m.uci] }))
  })
}

export const positionAt = (drill, step) => {
  const g = new Game(drill.fen)
  for (const uci of drill.solution.slice(0, step)) g.play(uciToMove(g.pos, uci))
  return g
}

// 'wrong', 'correct' or 'solved'. Openings want the book move; elsewhere any mate counts too.
export function judge(drill, game, step, move) {
  if (!drill.exact) return judgeMove(game.pos, drill, step, move)
  if (moveToUci(move) !== drill.solution[step]) return 'wrong'
  return step + 1 >= drill.solution.length ? 'solved' : 'correct'
}
