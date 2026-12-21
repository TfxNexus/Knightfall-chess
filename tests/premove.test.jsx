import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { playMove } from './helpers.js'

beforeEach(() => localStorage.clear())

// A game against the weakest computer, so its replies are quick and never give check on move one
function startAgainstComputer(container) {
  fireEvent.click(screen.getByRole('radio', { name: /^Beginner/ }))
  fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
  playMove(container, 'e2', 'e4')
}
const announcer = () => screen.getByTestId('kf-announcer')

describe('premoves', () => {
  it('queues a move while the computer is thinking and plays it at once when its turn is over', async () => {
    const { container } = render(<ChessApp />)
    startAgainstComputer(container)
    expect(screen.getByText(/is thinking\. You can queue a premove/)).toBeInTheDocument()
    playMove(container, 'd2', 'd4')
    expect(container.querySelector('.kf-premove-arrow')).not.toBeNull()
    expect(container.querySelectorAll('.kf-sq.premove')).toHaveLength(2)
    expect(screen.getByText(/Premove set, Escape cancels it/)).toBeInTheDocument()
    await waitFor(() => expect(announcer()).toHaveTextContent('White pawn d2 to d4'), { timeout: 8000 })
    expect(container.querySelector('.kf-premove-arrow')).toBeNull()
  }, 12000)

  it('can be cancelled with Escape', async () => {
    const { container } = render(<ChessApp />)
    startAgainstComputer(container)
    playMove(container, 'd2', 'd4')
    expect(container.querySelector('.kf-premove-arrow')).not.toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(container.querySelector('.kf-premove-arrow')).toBeNull()
    await waitFor(() => expect(screen.getByText('Your move')).toBeInTheDocument(), { timeout: 8000 })
    await new Promise(r => setTimeout(r, 400))
    expect(announcer()).not.toHaveTextContent('d2 to d4') // it was not played
    expect(announcer()).toHaveTextContent('Black')
  }, 12000)

  it('only lets a piece go where it could go', () => {
    const { container } = render(<ChessApp />)
    startAgainstComputer(container)
    playMove(container, 'a1', 'a5') // the rook is boxed in by its own pawn
    expect(container.querySelector('.kf-premove-arrow')).toBeNull()
    playMove(container, 'e1', 'e5') // a king cannot move that far
    expect(container.querySelector('.kf-premove-arrow')).toBeNull()
  })

  it('shows where a piece could go while the computer thinks', () => {
    const { container } = render(<ChessApp />)
    startAgainstComputer(container)
    const board = container.querySelector('.kf-board')
    fireEvent.pointerDown(board, { clientX: 150, clientY: 750, button: 0, pointerId: 1 }) // b1 knight
    fireEvent.pointerUp(board, { clientX: 150, clientY: 750, button: 0, pointerId: 1 })
    expect(container.querySelectorAll('.kf-dot, .kf-ring').length).toBe(2) // a3 and c3
  })

  it('does nothing when premoves are switched off', () => {
    localStorage.setItem('knightfall:settings', JSON.stringify({ premoves: false }))
    const { container } = render(<ChessApp />)
    startAgainstComputer(container)
    expect(screen.queryByText(/queue a premove/)).toBeNull()
    playMove(container, 'd2', 'd4')
    expect(container.querySelector('.kf-premove-arrow')).toBeNull()
  })

  it('has a setting for it', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }))
    const toggle = screen.getByRole('checkbox', { name: /Premoves/ })
    expect(toggle).toBeChecked()
    fireEvent.click(toggle)
    expect(JSON.parse(localStorage.getItem('knightfall:settings')).premoves).toBe(false)
  })

  it('is not available in pass and play', () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    playMove(container, 'e2', 'e4')
    expect(screen.queryByText(/queue a premove/)).toBeNull()
  })
})
