import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { playMove } from './helpers.js'

beforeEach(() => localStorage.clear())

const openStats = () => fireEvent.click(screen.getByRole('tab', { name: 'Stats' }))
const row = name => screen.getByRole('row', { name: new RegExp(`^${name}`) })

// Starts a game against the computer (defaults: you are White, Club level), plays e4 and resigns.
function loseOnePlayedGame(container) {
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
  playMove(container, 'e2', 'e4')
  fireEvent.click(screen.getByRole('button', { name: 'Resign' }))
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Resign' }))
}

describe('stats tab', () => {
  it('starts empty', () => {
    render(<ChessApp />)
    openStats()
    expect(screen.getByText(/Finish a game against the computer/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset stats' })).toBeDisabled()
  })

  it('records a loss at the level that was played and saves it', () => {
    const { container } = render(<ChessApp />)
    loseOnePlayedGame(container)
    openStats()
    expect(within(row('Club')).getAllByRole('cell').map(c => c.textContent)).toEqual(['0', '1', '0', '0%'])
    expect(within(row('Master')).getAllByRole('cell').map(c => c.textContent)).toEqual(['0', '0', '0', 'None yet'])
    expect(JSON.parse(localStorage.getItem('knightfall:stats'))[3]).toEqual({ w: 0, l: 1, d: 0 })
  })

  it('does not count pass and play games', () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    playMove(container, 'e2', 'e4')
    fireEvent.click(screen.getByRole('button', { name: 'Resign' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Resign' }))
    openStats()
    expect(screen.getByRole('button', { name: 'Reset stats' })).toBeDisabled()
  })

  it('survives a reload and can be reset after confirming', () => {
    const first = render(<ChessApp />)
    loseOnePlayedGame(first.container)
    first.unmount()
    render(<ChessApp />)
    openStats()
    expect(within(row('Club')).getAllByRole('cell')[1].textContent).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: 'Reset stats' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reset' }))
    expect(within(row('Club')).getAllByRole('cell')[1].textContent).toBe('0')
    expect(JSON.parse(localStorage.getItem('knightfall:stats'))[3]).toEqual({ w: 0, l: 0, d: 0 })
  })

  it('backfills from games saved before stats existed', () => {
    localStorage.setItem('knightfall:archive', JSON.stringify([
      { id: 'a', mode: 'computer', level: 5, white: 'You', black: 'Computer (Master)', result: '1-0', reason: 'checkmate', plies: 40, pgn: '' },
    ]))
    render(<ChessApp />)
    openStats()
    expect(within(row('Master')).getAllByRole('cell').map(c => c.textContent)).toEqual(['1', '0', '0', '100%'])
  })
})
