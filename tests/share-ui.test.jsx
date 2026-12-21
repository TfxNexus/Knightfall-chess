import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { Game } from '../src/engine/game.js'
import { encodePgn } from '../src/share.js'

const link = sans => {
  const g = new Game()
  for (const s of sans) g.playSan(s)
  return '#pgn=' + encodePgn(g.pgn({ White: 'Ann', Black: 'Bo' }))
}

beforeEach(() => { localStorage.clear(); window.location.hash = '' })
afterEach(() => { window.location.hash = ''; vi.restoreAllMocks() })

describe('opening a share link', () => {
  it('loads the shared game into the analysis board and tidies the address bar', async () => {
    window.location.hash = link(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])
    render(<ChessApp />)
    expect(screen.getByText('Shared game loaded into the analysis board')).toBeInTheDocument()
    expect(screen.getByText('Ruy Lopez')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bb5|♗b5/ })).toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe(''))
  })

  it('says so when the link is unreadable', () => {
    window.location.hash = '#pgn=!!!'
    render(<ChessApp />)
    expect(screen.getByText('That share link could not be read')).toBeInTheDocument()
    expect(screen.getByText('Choose how you want to play')).toBeInTheDocument()
  })

  it('leaves a saved game in progress untouched', () => {
    localStorage.setItem('knightfall:active', JSON.stringify({
      startFen: new Game().startFen, moves: ['e2e4'],
      session: { id: 'x', mode: 'local', humanColor: 'w', level: 3, tc: { id: 'none', base: 0, inc: 0 }, names: { w: 'White', b: 'Black' } },
      clock: { w: 0, b: 0 },
    }))
    window.location.hash = link(['d4', 'd5'])
    render(<ChessApp />)
    expect(screen.getByRole('button', { name: /d5/ })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('knightfall:active')).moves).toEqual(['e2e4'])
  })

  it('opens a link pasted while the app is already running', async () => {
    render(<ChessApp />)
    act(() => { window.location.hash = link(['c4', 'e5']) })
    await waitFor(() => expect(screen.getByText('English Opening: Reversed Sicilian')).toBeInTheDocument())
  })
})

describe('copying a share link', () => {
  it('copies a URL containing the game', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    expect(screen.getByRole('button', { name: /Share link/ })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. e4 e5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Load PGN' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.click(screen.getByRole('button', { name: /Share link/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toMatch(/#pgn=[A-Za-z0-9_-]+$/)
    expect(await screen.findByText('Share link copied')).toBeInTheDocument()
  })
})
