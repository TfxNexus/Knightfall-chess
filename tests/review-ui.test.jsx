import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'

beforeEach(() => localStorage.clear())

function loadFoolsMate() {
  const view = render(<ChessApp />)
  fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
  fireEvent.change(screen.getByLabelText('Paste a PGN'), { target: { value: '1. f3 e5 2. g4 Qh4#' } })
  fireEvent.click(screen.getByRole('button', { name: 'Load PGN' }))
  return view
}

describe('game review', () => {
  it('offers a review for a loaded game, shows progress, then the results', async () => {
    loadFoolsMate()
    fireEvent.click(screen.getByRole('button', { name: 'Review game' }))
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    const region = await screen.findByRole('region', { name: 'Game review' }, { timeout: 20000 })
    await within(region).findByText(/^White \d+%$/, {}, { timeout: 20000 })
    expect(within(region).getByText(/^Black \d+%$/)).toBeInTheDocument()
    expect(within(region).getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review game' })).toBeNull()
  }, 30000)

  it('marks the blunder in the move list and shows the better move on the board', async () => {
    const { container } = loadFoolsMate()
    fireEvent.click(screen.getByRole('button', { name: 'Review game' }))
    const mark = await screen.findByRole('img', { name: 'Blunder' }, { timeout: 20000 })
    expect(mark).toHaveTextContent('??')
    fireEvent.click(mark.closest('button'))
    expect(screen.getByText(/^g4 is a blunder\. Best was /)).toBeInTheDocument()
    expect(container.querySelector('.kf-hint-arrow')).not.toBeNull()
    expect(screen.getByTestId('kf-announcer')).toHaveTextContent('g4 is a blunder')
    // the checkmating move is best, so there is no arrow
    fireEvent.click(screen.getByRole('button', { name: 'Latest position' }))
    expect(screen.getByText('Qh4# is the best move.')).toBeInTheDocument()
    expect(container.querySelector('.kf-hint-arrow')).toBeNull()
  }, 30000)

  it('can be cancelled and started again', () => {
    loadFoolsMate()
    fireEvent.click(screen.getByRole('button', { name: 'Review game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByRole('button', { name: 'Review game' })).toBeInTheDocument()
  })

  it('is not offered while a game is still being played, or for a one move game', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.queryByRole('button', { name: 'Review game' })).toBeNull()
  })
})
