import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'

beforeEach(() => localStorage.clear())
const root = c => c.querySelector('.kf')
const openSettings = () => fireEvent.click(screen.getByRole('tab', { name: 'Settings' }))

describe('appearance settings', () => {
  it('switches theme, piece set and outline style, and remembers them', () => {
    const first = render(<ChessApp />)
    expect(root(first.container)).toHaveAttribute('data-pieces', 'classic')
    expect(root(first.container)).toHaveAttribute('data-piece-style', 'solid')
    openSettings()
    fireEvent.click(screen.getByRole('radio', { name: 'Midnight' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Flat' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Thin outline style/ }))
    expect(root(first.container)).toHaveAttribute('data-theme', 'midnight')
    expect(root(first.container)).toHaveAttribute('data-pieces', 'flat')
    expect(root(first.container)).toHaveAttribute('data-piece-style', 'outline')
    first.unmount()

    const second = render(<ChessApp />)
    expect(root(second.container)).toHaveAttribute('data-theme', 'midnight')
    expect(root(second.container)).toHaveAttribute('data-pieces', 'flat')
    expect(root(second.container)).toHaveAttribute('data-piece-style', 'outline')
  })

  it('draws different artwork for each piece set', () => {
    const { container } = render(<ChessApp />)
    const knight = () => container.querySelector('.kf-logo').innerHTML
    const classic = knight()
    openSettings()
    fireEvent.click(screen.getByRole('radio', { name: 'Flat' }))
    expect(knight()).not.toBe(classic)
  })

  it('ignores an unknown saved theme', () => {
    localStorage.setItem('knightfall:settings', JSON.stringify({ theme: 'neon', pieceSet: 'gothic' }))
    const { container } = render(<ChessApp />)
    expect(root(container)).toHaveAttribute('data-theme', 'green')
    expect(root(container)).toHaveAttribute('data-pieces', 'classic')
  })
})
