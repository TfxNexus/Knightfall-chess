import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'

beforeEach(() => localStorage.clear())

describe('ChessApp', () => {
  it('shows the setup screen, then starts a pass and play game', () => {
    render(<ChessApp />)
    expect(screen.getByText('Choose how you want to play')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByText('White to move')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resign' })).toBeInTheDocument()
  })

  it('loads a PGN into the analysis board', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. e4 e5 2. Nf3 Nc6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Load PGN' }))
    expect(screen.getByRole('button', { name: /c6/ })).toBeInTheDocument()
  })

  it('reports a bad FEN instead of crashing', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.change(screen.getByLabelText('Start from a FEN position'), { target: { value: 'garbage' } })
    fireEvent.click(screen.getByRole('button', { name: 'Load' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('opening names', () => {
  it('shows the ECO code and name for a loaded game and updates when stepping back', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. e4 e5 2. Nf3 Nc6 3. Bb5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Load PGN' }))
    expect(screen.getByText('C60')).toBeInTheDocument()
    expect(screen.getByText(/^Ruy Lopez$/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'First position' }))
    expect(screen.queryByText('C60')).toBeNull()
  })
})
