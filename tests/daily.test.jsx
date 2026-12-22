import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChessApp from '../src/ChessApp.jsx'
import { PUZZLES, cleanPuzzleStats, dailyPuzzle, dateKey, emptyPuzzleStats, recordSolved } from '../src/puzzles/puzzles.js'
import { playMove } from './helpers.js'

const dayKey = n => new Date(n * 86400000).toISOString().slice(0, 10)

afterEach(() => { vi.useRealTimers(); localStorage.clear() })

describe('daily puzzle', () => {
  it('is fixed for a date and visits every puzzle before repeating', () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(dailyPuzzle('2026-12-22')).toBe(dailyPuzzle('2026-12-22'))
    const ids = PUZZLES.map((_, i) => dailyPuzzle(dayKey(20800 + i)).id)
    expect(new Set(ids).size).toBe(PUZZLES.length)
  })

  it('records the day only when the daily puzzle is solved, and keeps it in storage', () => {
    const today = '2026-12-22'
    const id = dailyPuzzle(today).id
    const other = PUZZLES.find(p => p.id !== id).id
    expect(recordSolved(emptyPuzzleStats(), other, { clean: true, today }).daily).toBeUndefined()
    const done = recordSolved(emptyPuzzleStats(), id, { clean: true, today })
    expect(cleanPuzzleStats(done).daily).toBe(today)
    expect(cleanPuzzleStats({ daily: 'soon' }).daily).toBeUndefined()
  })

  it('opens from the panel and shows as solved afterwards', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 13, 12)) // a day whose puzzle is the one-move p001
    const { container } = render(<ChessApp />)
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    fireEvent.click(screen.getByRole('button', { name: 'Daily puzzle' }))
    playMove(container, 'd1', 'd8')
    fireEvent.click(screen.getByRole('button', { name: 'Exit puzzles' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Puzzles' }))
    expect(screen.getByRole('button', { name: 'Daily puzzle (solved)' })).toBeInTheDocument()
  })
})
