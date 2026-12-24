import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { Game } from '../src/engine/game.js'
import { handleRequest } from '../src/engine/request.js'
import { createSearcher } from '../src/engine/search.js'
import { load } from '../src/storage.js'

afterEach(() => { cleanup(); localStorage.clear() })

const click = name => fireEvent.click(screen.getByRole('button', { name }))

describe('a game in progress', () => {
  it('survives loading another game, and can be resumed', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    click('Start game')
    fireEvent.change(screen.getByLabelText('Type a move'), { target: { value: 'e4' } })
    click('Move')
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. d4 d5' } })
    click('Load PGN')
    click('New game')
    expect(load('active', null).moves).toEqual(['e2e4'])
    click('Resume your saved game')
    expect(screen.getByRole('img', { name: 'White pawn on e4' })).toBeTruthy()
  })
})

describe('PGN import', () => {
  it('skips variations nested inside variations', () => {
    const game = Game.fromPgn('1. e4 (1. d4 d5 (1... Nf6 2. c4)) e5 2. Nf3 *')
    expect(game.history.map(h => h.san)).toEqual(['e4', 'e5', 'Nf3'])
  })
})

describe('analysis of a forced move', () => {
  it('searches past the only legal move instead of returning the static score', () => {
    // White must play Kxa2, leaving a bare king against a rook
    const startFen = '7k/8/8/8/8/1r6/r7/K7 w - - 0 1'
    expect(Game.fromMoves(startFen, []).legalMoves()).toHaveLength(1)
    const r = handleRequest(createSearcher(), { type: 'analyse', startFen, moves: [], depth: 3, timeMs: 2000 })
    expect(r.depth).toBeGreaterThan(0)
    expect(r.score).toBeLessThan(-300)
  })
})

describe('pages', () => {
  it('keeps each page in the address, so a reload stays there', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }))
    expect(window.location.hash).toBe('#settings')
    cleanup()
    render(<ChessApp />)
    expect(screen.getByRole('tab', { name: 'Settings' }).getAttribute('aria-selected')).toBe('true')
  })

  it('opens a saved game from its address, ready to watch', () => {
    localStorage.setItem('knightfall:archive', JSON.stringify([{ id: 'x1', date: new Date().toISOString(), mode: 'online', white: 'You', black: 'Opponent', result: '1-0', reason: 'resign', plies: 2, pgn: '1. e4 e5 1-0' }]))
    window.history.replaceState(null, '', '#games/x1')
    render(<ChessApp />)
    expect(screen.getByRole('button', { name: 'Watch' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Engine review' })).toBeTruthy()
  })
})
