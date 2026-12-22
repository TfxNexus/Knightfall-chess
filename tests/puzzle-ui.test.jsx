import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { PUZZLES, puzzlesFor } from '../src/puzzles/puzzles.js'
import { playMove } from './helpers.js'

beforeEach(() => localStorage.clear())

// p001 is the back rank mate Rd8# with White to move
const openPuzzles = () => {
  fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
  fireEvent.click(screen.getByRole('button', { name: /^(Start|Continue) puzzles$/ }))
}
const saved = () => JSON.parse(localStorage.getItem('knightfall:puzzles'))

describe('puzzle mode', () => {
  it('shows the record and starts with the easiest puzzle', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    expect(screen.getByText(`0 of ${PUZZLES.length}`)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start puzzles' }))
    expect(screen.getByRole('heading', { name: /Mate in 1/ })).toBeInTheDocument()
    expect(screen.getByText('Find the best move for White.')).toBeInTheDocument()
  })

  it('counts a clean solve toward the streak and shows no game over screen', () => {
    const { container } = render(<ChessApp />)
    openPuzzles()
    playMove(container, 'd1', 'd8')
    expect(screen.getByText('Solved! That counts toward your streak.')).toBeInTheDocument()
    expect(screen.queryByText('White won')).toBeNull()
    expect(saved()).toMatchObject({ streak: 1, best: 1, attempts: 1, clean: 1, solved: { p001: true } })
    expect(screen.getByRole('button', { name: 'Next puzzle' })).toBeInTheDocument()
    // the board is locked once solved
    expect(screen.queryByRole('button', { name: 'Hint' })).toBeNull()
  })

  it('rejects a wrong move, ends the streak and lets you try again', () => {
    localStorage.setItem('knightfall:puzzles', JSON.stringify({ solved: {}, streak: 4, best: 4, attempts: 4, clean: 4 }))
    const { container } = render(<ChessApp />)
    openPuzzles()
    playMove(container, 'd1', 'd2')
    expect(screen.getByText('That is not the best move. Try again.')).toBeInTheDocument()
    expect(saved().streak).toBe(0)
    expect(saved().best).toBe(4)
    playMove(container, 'd1', 'd8')
    expect(screen.getByText('Solved.')).toBeInTheDocument() // solved, but not cleanly
    expect(saved()).toMatchObject({ streak: 0, attempts: 5, clean: 4 })
  })

  it('shows the move with a hint, which keeps the solve out of the streak', () => {
    const { container } = render(<ChessApp />)
    openPuzzles()
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(container.querySelector('.kf-hint-arrow')).not.toBeNull()
    playMove(container, 'd1', 'd8')
    expect(screen.getByText('Solved.')).toBeInTheDocument()
    expect(saved()).toMatchObject({ streak: 0, clean: 0, attempts: 1 })
  })

  it('works with the H key', () => {
    const { container } = render(<ChessApp />)
    openPuzzles()
    fireEvent.keyDown(window, { key: 'h' })
    expect(container.querySelector('.kf-hint-arrow')).not.toBeNull()
  })

  it('can show the solution, which ends the streak, and move on', () => {
    const { container } = render(<ChessApp />)
    openPuzzles()
    fireEvent.click(screen.getByRole('button', { name: 'Show solution' }))
    expect(screen.getByText('Solution: Rd8#')).toBeInTheDocument()
    expect(container.querySelector('.kf-hint-arrow')).not.toBeNull()
    expect(saved()).toMatchObject({ streak: 0, attempts: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Next puzzle' }))
    expect(screen.getByText(/^Find the best move for /)).toBeInTheDocument()
    expect(screen.queryByText('Solution: Rd8#')).toBeNull()
  })

  it('moves on to the next unsolved puzzle after skipping', () => {
    render(<ChessApp />)
    openPuzzles()
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    expect(saved().attempts).toBe(1)
    expect(Object.keys(saved().solved)).toEqual([]) // skipped, not solved
    expect(screen.getByRole('button', { name: 'Hint' })).toBeEnabled()
  })

  it('keeps the record after a reload', () => {
    const first = render(<ChessApp />)
    openPuzzles()
    playMove(first.container, 'd1', 'd8')
    first.unmount()
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    expect(screen.getByText('1 of ' + PUZZLES.length)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue puzzles' })).toBeInTheDocument()
  })

  it('does not interrupt a game in progress', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    expect(screen.getByRole('button', { name: 'Start puzzles' })).toBeDisabled()
    expect(screen.getByText(/Finish or resign your current game first/)).toBeInTheDocument()
  })

  it('leaves puzzles for a fresh game setup, and never saves a puzzle as a game', () => {
    const { container } = render(<ChessApp />)
    openPuzzles()
    playMove(container, 'd1', 'd8')
    fireEvent.click(screen.getByRole('button', { name: 'Exit puzzles' }))
    expect(screen.getByText('Choose how you want to play')).toBeInTheDocument()
    expect(localStorage.getItem('knightfall:archive')).toBeNull()
    expect(localStorage.getItem('knightfall:active')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Stats' }))
    expect(within(screen.getByRole('table')).getAllByRole('row').length).toBeGreaterThan(0)
  })

  it('never feeds the evaluation bar, which would give the answer away', async () => {
    localStorage.setItem('knightfall:settings', JSON.stringify({ evalBar: true }))
    render(<ChessApp />)
    openPuzzles()
    await new Promise(r => setTimeout(r, 900)) // long enough for an engine evaluation to have arrived
    expect(screen.getByRole('img', { name: 'Evaluation loading' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Type a move')).toBeNull()
  })

  it('filters by theme, remembers the choice and only names themes afterwards', () => {
    const first = render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Theme' }), { target: { value: 'fork' } })
    first.unmount()

    render(<ChessApp />)
    openPuzzles()
    expect(screen.queryByText(/^Themes:/)).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Theme' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show solution' }))
    expect(screen.getByText(/^Themes: .*Fork/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveValue('fork')
  })

  it('uses a newly chosen theme for the next puzzle', () => {
    render(<ChessApp />)
    openPuzzles()
    fireEvent.click(screen.getByRole('button', { name: 'Show solution' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Theme' }), { target: { value: 'promotion' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next puzzle' }))
    expect(screen.getByRole('heading', { name: new RegExp(puzzlesFor('promotion')[0].title) })).toBeInTheDocument()
  })
})
