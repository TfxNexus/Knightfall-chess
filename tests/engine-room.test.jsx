import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { EngineRoom } from '../src/ui/EngineRoom.jsx'
import { createSearcher } from '../src/engine/search.js'
import { handleRequest } from '../src/engine/request.js'
import { Game } from '../src/engine/game.js'
import { sanToMove } from '../src/engine/san.js'
import { START_FEN } from '../src/engine/constants.js'
import { playMove } from './helpers.js'

const levels = { 9: { maxDepth: 5, timeMs: 20000, noise: 0, blunder: 0, book: false } }
const ask = (moves, watch, startFen = START_FEN) => {
  const seen = []
  const result = handleRequest(createSearcher(), { type: 'best', startFen, moves, level: 9, levels, watch }, p => seen.push(p))
  return { seen, result }
}

describe('watching a search', () => {
  it('reports every finished depth with a legal line that starts with the chosen move', () => {
    const moves = ['e2e4', 'e7e5', 'g1f3']
    const { seen, result } = ask(moves, true)
    expect(seen.map(p => p.depth)).toEqual([1, 2, 3, 4, 5])
    const last = seen.at(-1)
    expect(last.score).toBe(result.score)
    expect(last.line.length).toBeGreaterThan(1)
    const { pos } = Game.fromMoves(START_FEN, moves)
    last.line.forEach((san, i) => {
      const m = sanToMove(pos, san)
      expect(m, san).not.toBeNull()
      if (i === 0) expect({ from: m.from, to: m.to }).toEqual({ from: result.move.from, to: result.move.to })
      pos.makeMove(m)
    })
  })

  it('searches exactly the same positions whether or not it is watched', () => {
    const moves = ['d2d4', 'd7d5', 'c2c4', 'e7e6']
    const quiet = ask(moves, false)
    expect(quiet.seen).toEqual([])
    expect(ask(moves, true).result).toEqual(quiet.result)
  })

  it('ends the line at mate', () => {
    const { seen } = ask([], true, '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1')
    expect(seen.at(-1).line).toEqual(['Ra8#'])
  })
})

describe('the engine room panel', () => {
  beforeEach(() => localStorage.clear())
  const panel = (thought, thinking = false) => render(<EngineRoom open onToggle={() => {}} thought={thought} thinking={thinking} />)

  it('explains moves that needed no search', () => {
    panel({ book: true })
    expect(screen.getByText(/opening book/)).toBeInTheDocument()
    panel({ forced: true, nodes: 0 })
    expect(screen.getByText(/Only one legal move/)).toBeInTheDocument()
    panel({ nodes: 0 })
    expect(screen.getByText(/at random/)).toBeInTheDocument()
  })

  it('shows depth, positions, score and line', () => {
    panel({ depth: 6, nodes: 12345, score: -40, line: ['e5', 'Nf3'] }, true)
    for (const text of ['6', '12,345', '-0.4', 'e5 Nf3']) expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('starts closed, remembers being opened and fills in after the computer moves', async () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: /^Casual/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    const toggle = screen.getByRole('button', { name: 'Engine room' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(JSON.parse(localStorage.getItem('knightfall:settings')).engineRoom).toBe(true)
    playMove(container, 'a2', 'a3')
    await waitFor(() => expect(screen.getByText('Your move')).toBeInTheDocument(), { timeout: 10000 })
    expect(container.querySelector('#kf-engine-body')).toHaveTextContent(/Expected|opening book|at random/)
  }, 15000)
})
