import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { Position } from '../src/engine/position.js'
import { explain, evaluate } from '../src/engine/evaluate.js'
import { countTree } from '../src/engine/tree.js'
import { createSearcher } from '../src/engine/search.js'
import { handleRequest } from '../src/engine/request.js'
import { START_FEN } from '../src/engine/constants.js'
import { fenFromEditor, squaresFromFen, validateSetup } from '../src/engine/editor.js'
import { EXAMPLES } from '../src/ui/explainExamples.js'
import { PUZZLES } from '../src/puzzles/puzzles.js'

const at = fen => explain(new Position(fen))

describe('splitting the evaluation', () => {
  it('always adds up to the score the search uses', () => {
    for (const { fen } of [...PUZZLES, ...EXAMPLES, { fen: START_FEN }]) {
      const pos = new Position(fen)
      const { score, parts } = explain(pos)
      expect(Object.values(parts).reduce((a, b) => a + b, 0), fen).toBe(score)
      expect((pos.turn === 1 ? score : -score) + 0, fen).toBe(evaluate(pos) + 0)
    }
  })

  it('has examples that are legal and really show their idea', () => {
    for (const x of EXAMPLES) {
      expect(validateSetup(squaresFromFen(x.fen)).ok, x.id).toBe(true)
      expect(fenFromEditor(squaresFromFen(x.fen)), x.id).toBe(x.fen)
      const { material: _material, ...ideas } = at(x.fen).parts
      const top = Object.keys(ideas).reduce((a, b) => (Math.abs(ideas[b]) > Math.abs(ideas[a]) ? b : a))
      expect(top, x.id).toBe(x.part)
    }
  })

  it('has hints that do what they say', () => {
    const part = (id, fen) => at(fen || EXAMPLES.find(x => x.id === id).fen).parts[EXAMPLES.find(x => x.id === id).part]
    expect(at('r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 1').parts.activity).toBe(0)
    expect(part('rook', 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/1R3RK1 w - - 0 1')).toBe(0)
    expect(part('king', 'r1bq1rk1/ppp2ppp/2np1n2/4p3/4PP2/2NP1N2/PPPQ2PP/R1B2RK1 w - - 0 1')).toBeGreaterThan(part('king') + 20)
    expect(part('passed', '8/2p2kpp/2P5/8/8/8/5KP1/8 w - - 0 1')).toBeLessThan(part('passed') / 2)
    expect(part('pair', '2n1kb2/pppp1ppp/8/8/8/8/PPPP1PPP/2N1KB2 w - - 0 1')).toBe(0)
    expect(part('chase', '8/8/5K2/8/3k4/8/8/R7 w - - 0 1')).toBeLessThan(part('chase'))
  })
})

describe('the size of the tree', () => {
  it('matches the known counts and stops at the limit', () => {
    const pos = new Position(START_FEN)
    expect(countTree(pos, 1)).toBe(20)
    expect(countTree(pos, 3)).toBe(20 + 400 + 8902)
    expect(countTree(pos, 4, 5000)).toBe(5000)
    expect(pos.fen()).toBe(START_FEN)
  })

  it('compares it with what the search looked at', () => {
    const r = handleRequest(createSearcher(), { type: 'explore', startFen: START_FEN, moves: [] })
    expect(r).toMatchObject({ moves: 20, depth: 4, full: 20 + 400 + 8902 + 197281 })
    expect(r.nodes).toBeLessThan(r.full / 10)
    expect(handleRequest(createSearcher(), { type: 'explore', startFen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', moves: [] })).toEqual({ moves: 0 })
  })
})

describe('the explainer page', () => {
  beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/') })
  afterEach(() => window.history.replaceState(null, '', '/'))
  const row = name => screen.getByRole('row', { name: new RegExp(`^${name}`) })
  const press = name => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name},`) }))

  it('opens from the home page, follows a change and searches', async () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('button', { name: 'See how the engine scores' }))
    expect(window.location.hash).toBe('#engine')
    fireEvent.change(screen.getByLabelText('Example'), { target: { value: 'rook' } })
    expect(row('Rooks')).toHaveTextContent('+0.20')
    press('d1'); press('b1')
    expect(row('Rooks')).toHaveTextContent('0.00')
    expect(screen.getByText(/^Your change: -0\.\d\d, mostly/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Search this position' }))
    await waitFor(() => expect(screen.getByText('Looked at')).toBeInTheDocument(), { timeout: 10000 })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument()
  }, 15000)

  it('says what is wrong with an impossible position', () => {
    window.history.replaceState(null, '', '#engine')
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear board' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Each side needs exactly one king')
    expect(screen.queryByRole('table')).toBeNull()
  })
})
