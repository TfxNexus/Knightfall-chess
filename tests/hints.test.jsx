import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { HINTS_PER_SIDE } from '../src/hooks/useChessApp.js'
import { handleRequest } from '../src/engine/request.js'
import { createSearcher } from '../src/engine/search.js'
import { HINT_LEVEL } from '../src/engine/levels.js'
import { START_FEN } from '../src/engine/constants.js'

beforeEach(() => localStorage.clear())

function startLocal() {
  fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
  fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
}

const hintButton = n => screen.getByRole('button', { name: `Hint, ${n} left` })

describe('hints', () => {
  it('gives each side three hints', () => {
    expect(HINTS_PER_SIDE).toBe(3)
    render(<ChessApp />)
    startLocal()
    expect(hintButton(3)).toBeEnabled()
  })

  it('draws a hint arrow, spends one hint for the side to move and announces the move', async () => {
    const { container } = render(<ChessApp />)
    startLocal()
    fireEvent.click(hintButton(3))
    await waitFor(() => expect(container.querySelector('.kf-hint-arrow')).not.toBeNull(), { timeout: 8000 })
    expect(screen.getByText(/^Hint: .+ 2 hints left\.$/)).toBeInTheDocument()
    expect(hintButton(2)).toBeEnabled()
  }, 12000)

  it('keeps hint counts separate per side and saves them for reload', async () => {
    const first = render(<ChessApp />)
    startLocal()
    fireEvent.click(hintButton(3))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hint, 2 left' })).toBeInTheDocument(), { timeout: 8000 })
    // White plays e4, so Black to move still has all three hints
    const board = first.container.querySelector('.kf-board')
    board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800 })
    board.setPointerCapture = () => {}
    const press = (x, y, type) => fireEvent[type](board, { clientX: x, clientY: y, button: 0, pointerId: 1 })
    press(450, 650, 'pointerDown') // e2
    press(450, 650, 'pointerUp')
    press(450, 450, 'pointerDown') // e4
    await waitFor(() => expect(screen.getByText('Black to move')).toBeInTheDocument())
    expect(hintButton(3)).toBeEnabled()
    first.unmount()
    // reload: the same counts come back
    render(<ChessApp />)
    expect(screen.getByText('Black to move')).toBeInTheDocument()
    expect(hintButton(3)).toBeEnabled()
    const saved = JSON.parse(localStorage.getItem('knightfall:active'))
    expect(saved.hints).toEqual({ w: 2, b: 3 })
  }, 15000)

  it('has no hint button on the analysis board', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. e4 e5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Load PGN' }))
    expect(screen.queryByRole('button', { name: /^Hint/ })).toBeNull()
  })
})

describe('hint engine request', () => {
  const hint = { type: 'best', level: 'hint', levels: { hint: HINT_LEVEL }, moves: [] }

  it('returns a legal best move for the start position (from the book)', () => {
    const r = handleRequest(createSearcher(), { ...hint, startFen: START_FEN })
    expect(r.move).toBeTruthy()
  })

  it('searches at full depth when the position is out of book', () => {
    const r = handleRequest(createSearcher(), { ...hint, startFen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1' })
    expect(r.move).toBeTruthy()
    expect(r.depth).toBe(5)
  }, 10000)
})
