import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// A puzzle that needs three moves, so the opponent has to answer in the middle:
// Rd8+ Rxd8 Rxd8# (the rook on d2 goes first, the rook on d1 finishes)
vi.mock('../src/puzzles/data.js', () => ({
  PUZZLES: [{
    id: 'p001', level: 2, theme: 'mate', title: 'Mate in 2',
    fen: 'r5k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', solution: ['d2d8', 'a8d8', 'd1d8'],
  }],
}))

const { default: ChessApp } = await import('../src/ChessApp.jsx')
const { playMove } = await import('./helpers.js')

beforeEach(() => localStorage.clear())

describe('a puzzle with a reply', () => {
  it('lets the opponent answer, then asks for the next move and solves it', async () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start puzzles' }))
    playMove(container, 'd2', 'd8')
    expect(screen.getByText('Correct. Watch the reply.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hint' })).toBeDisabled() // the board waits for the reply
    await waitFor(() => expect(screen.getByText('Correct! Keep going.')).toBeInTheDocument(), { timeout: 3000 })
    expect(screen.getByTestId('kf-announcer')).toHaveTextContent('Black rook a8 to d8, captures rook')
    playMove(container, 'd1', 'd8')
    expect(screen.getByText('Solved! That counts toward your streak.')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('knightfall:puzzles'))).toMatchObject({ streak: 1, clean: 1 })
  })

  it('makes a wrong second move a mistake without undoing the first', async () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start puzzles' }))
    playMove(container, 'd2', 'd8')
    await waitFor(() => expect(screen.getByText('Correct! Keep going.')).toBeInTheDocument(), { timeout: 3000 })
    playMove(container, 'd1', 'd2')
    expect(screen.getByText('That is not the best move. Try again.')).toBeInTheDocument()
    playMove(container, 'd1', 'd8')
    expect(screen.getByText('Solved.')).toBeInTheDocument()
  })
})
