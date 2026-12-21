import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { playMove } from './helpers.js'

beforeEach(() => localStorage.clear())

const openEditor = () => {
  const view = render(<ChessApp />)
  fireEvent.click(screen.getByRole('button', { name: 'Set up a position in the board editor' }))
  const board = view.container.querySelector('.kf-edit-board')
  board.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 800, width: 800, height: 800 })
  return { ...view, board }
}
// where the middle of a square is, with White at the bottom
const at = name => ({ clientX: ('abcdefgh'.indexOf(name[0]) + 0.5) * 100, clientY: (8 - Number(name[1]) + 0.5) * 100 })
const square = name => screen.getByRole('button', { name: new RegExp(`^${name},`) })
const label = name => square(name).getAttribute('aria-label')
const tool = name => screen.getByRole('button', { name, pressed: undefined })
const dragTo = (target, from, to) => {
  fireEvent.pointerDown(target, { ...at(from), button: 0 })
  fireEvent.pointerMove(window, to)
  fireEvent.pointerUp(window, to)
}

describe('board editor', () => {
  it('opens on the start position and goes back', () => {
    openEditor()
    expect(label('e1')).toBe('e1, White king')
    expect(label('e4')).toBe('e4, empty')
    expect(screen.getByRole('radio', { name: 'White' })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Choose how you want to play')).toBeInTheDocument()
  })

  it('places a piece picked in the tray by clicking, and removes it with a second click', () => {
    openEditor()
    fireEvent.click(tool('White queen'))
    fireEvent.click(square('d4'))
    expect(label('d4')).toBe('d4, White queen')
    fireEvent.click(square('d4'))
    expect(label('d4')).toBe('d4, empty')
  })

  it('erases with the eraser', () => {
    openEditor()
    fireEvent.click(tool('Erase pieces'))
    fireEvent.click(square('a1'))
    expect(label('a1')).toBe('a1, empty')
  })

  it('drags a piece from the tray onto the board', () => {
    openEditor()
    dragTo(tool('Black knight'), 'a1', at('f6'))
    expect(label('f6')).toBe('f6, Black knight')
    expect(label('f3')).toBe('f3, empty')
  })

  it('drags a piece to a new square', () => {
    openEditor()
    dragTo(square('e2'), 'e2', at('e4'))
    expect(label('e4')).toBe('e4, White pawn')
    expect(label('e2')).toBe('e2, empty')
  })

  it('removes a piece that is dropped off the board', () => {
    openEditor()
    dragTo(square('d8'), 'd8', { clientX: 1200, clientY: 300 })
    expect(label('d8')).toBe('d8, empty')
  })

  it('moves a piece with two clicks when the hand tool is chosen', () => {
    openEditor()
    fireEvent.click(square('g1'))
    expect(square('g1')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(square('f3'))
    expect(label('f3')).toBe('f3, White knight')
    expect(label('g1')).toBe('g1, empty')
  })

  it('moves between squares with the arrow keys', () => {
    openEditor()
    square('e1').focus()
    fireEvent.keyDown(square('e1'), { key: 'ArrowUp' })
    expect(square('e2')).toHaveFocus()
    fireEvent.keyDown(square('e2'), { key: 'ArrowLeft' })
    expect(square('d2')).toHaveFocus()
  })

  it('explains what is wrong with a position and blocks it', () => {
    openEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Clear board' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Each side needs exactly one king')
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Play the computer from here' })).toBeDisabled()
    fireEvent.click(tool('White king')); fireEvent.click(square('e1'))
    fireEvent.click(tool('Black king')); fireEvent.click(square('e8'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeEnabled()
    fireEvent.click(tool('White rook')); fireEvent.click(square('e4')) // checks the black king
    fireEvent.click(screen.getByRole('radio', { name: 'White' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Black is in check but it is not their move')
    fireEvent.click(screen.getByRole('radio', { name: 'Black' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('only offers castling that the pieces allow', () => {
    openEditor()
    const shortWhite = screen.getByRole('checkbox', { name: 'White, short castle (O-O)' })
    expect(shortWhite).toBeChecked()
    dragTo(square('h1'), 'h1', { clientX: 1200, clientY: 300 })
    expect(shortWhite).toBeDisabled()
    expect(shortWhite).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'White, long castle (O-O-O)' })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'White, long castle (O-O-O)' }))
    expect(screen.getByRole('checkbox', { name: 'White, long castle (O-O-O)' })).not.toBeChecked()
  })

  it('reads a FEN typed in, and says when it cannot', () => {
    openEditor()
    fireEvent.change(screen.getByLabelText('FEN'), { target: { value: 'k7/8/8/8/8/8/8/K6R b - - 0 1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply FEN' }))
    expect(label('h1')).toBe('h1, White rook')
    expect(label('e2')).toBe('e2, empty')
    expect(screen.getByRole('radio', { name: 'Black' })).toBeChecked()
    fireEvent.change(screen.getByLabelText('FEN'), { target: { value: 'nonsense' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply FEN' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Bad FEN board')
  })

  it('analyses the position it built', () => {
    const { container } = openEditor()
    fireEvent.change(screen.getByLabelText('FEN'), { target: { value: 'k7/8/8/8/8/8/8/K6R w - - 0 1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply FEN' }))
    fireEvent.click(screen.getByRole('button', { name: 'Analyse' }))
    expect(screen.queryByRole('group', { name: /Board editor/ })).toBeNull()
    expect(container.querySelectorAll('.kf-pc')).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'New game' })).toBeInTheDocument() // the analysis board
  })

  it('starts a game against the computer from the position', () => {
    const { container } = openEditor()
    fireEvent.change(screen.getByLabelText('FEN'), { target: { value: 'k7/8/8/8/8/8/8/K6R w - - 0 1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply FEN' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play the computer from here' }))
    expect(container.querySelectorAll('.kf-pc')).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Resign' })).toBeInTheDocument()
    expect(screen.getByText('Your move')).toBeInTheDocument()
  })

  it('will not replace a game in progress', () => {
    render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.click(screen.getByRole('button', { name: /Edit position/ }))
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Play the computer from here' })).toBeDisabled()
    expect(screen.getByText(/Finish or resign your current game first/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Play' }))
    expect(screen.getByRole('button', { name: 'Resign' })).toBeInTheDocument() // the game is untouched
  })

  it('opens on the current position from the Games tab', () => {
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pass and play' }))
    fireEvent.click(screen.getByRole('radio', { name: 'No limit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
    playMove(container, 'e2', 'e4')
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }))
    fireEvent.click(screen.getByRole('button', { name: /Edit position/ }))
    expect(label('e4')).toBe('e4, White pawn')
    expect(label('e2')).toBe('e2, empty')
    expect(screen.getByRole('radio', { name: 'Black' })).toBeChecked()
  })
})
