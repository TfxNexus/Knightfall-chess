import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'

beforeEach(() => localStorage.clear())

function startLocal() {
  fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
  fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
}
const field = () => screen.getByLabelText('Type a move')
const submit = text => {
  fireEvent.change(field(), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Move' }))
}
const announcer = () => screen.getByTestId('kf-announcer')

describe('typing moves', () => {
  it('plays a typed move, clears the field and announces it', () => {
    render(<ChessApp />)
    startLocal()
    submit('e4')
    expect(screen.getByText('Black to move')).toBeInTheDocument()
    expect(field()).toHaveValue('')
    expect(announcer()).toHaveTextContent('White pawn e2 to e4.')
    submit('nf6')
    expect(announcer()).toHaveTextContent('Black knight g8 to f6.')
  })

  it('submits with Enter and shows a helpful error for an illegal move', () => {
    render(<ChessApp />)
    startLocal()
    fireEvent.change(field(), { target: { value: 'e5' } })
    fireEvent.submit(field().closest('form'))
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('e5 is not a legal move here')
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(field(), { target: { value: 'e4' } })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('moves focus to the field when / is pressed', () => {
    render(<ChessApp />)
    startLocal()
    expect(field()).not.toHaveFocus()
    fireEvent.keyDown(window, { key: '/' })
    expect(field()).toHaveFocus()
  })

  it('does not treat typing in the field as a board shortcut', () => {
    render(<ChessApp />)
    startLocal()
    submit('e4')
    field().focus()
    fireEvent.keyDown(field(), { key: 'ArrowLeft' })
    expect(announcer()).toHaveTextContent('White pawn e2 to e4.')
  })

  it('refuses a move while the computer is thinking', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Black' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    submit('e5')
    expect(screen.getByRole('alert')).toHaveTextContent('Wait for the computer to move')
  })

  it('announces history navigation', () => {
    render(<ChessApp />)
    startLocal()
    submit('e4')
    submit('e5')
    fireEvent.click(screen.getByRole('button', { name: 'Previous move' }))
    expect(announcer()).toHaveTextContent('Move 1 of 2. White pawn e2 to e4.')
  })

  it('announces how a game ends', () => {
    render(<ChessApp />)
    startLocal()
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) submit(m)
    expect(announcer()).toHaveTextContent('Black queen d8 to h4, checkmate. Game over. Black won by checkmate.')
  })
})
