import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { makeBackup, pack, readBackup, restoreBackup } from '../src/backup.js'
import { BackupPanel } from '../src/ui/BackupPanel.jsx'
import { load, save } from '../src/storage.js'

const GAME = { id: 'g1', date: '2026-12-30T10:00:00.000Z', mode: 'computer', level: 3, white: 'You', black: 'Computer', result: '1-0', reason: 'resignation', plies: 4, pgn: '1. e4 e5 2. Nf3 Nc6 1-0', accuracy: { w: 91, b: 70 } }
const fill = () => {
  save('archive', [GAME])
  save('stats', { 1: { w: 2, l: 0, d: 0 }, 2: { w: 0, l: 0, d: 0 }, 3: { w: 1, l: 4, d: 1 }, 4: { w: 0, l: 0, d: 0 }, 5: { w: 0, l: 0, d: 0 } })
  save('puzzles', { solved: { p001: true }, streak: 1, best: 3, attempts: 5, clean: 2 })
  save('rush', 12)
  save('settings', { look: 2, theme: 'ocean', sound: false })
}
const everything = () => Object.fromEntries(['archive', 'stats', 'puzzles', 'rush', 'settings'].map(k => [k, load(k, null)]))
// the same file with its data changed and a matching checksum, as a hand-made file would have
const forge = change => pack({ archive: [{ ...GAME, ...change }] })

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

describe('backup files', () => {
  it('bring everything back in an empty browser', () => {
    fill()
    const before = everything()
    const file = makeBackup()
    localStorage.clear()
    const r = readBackup(file)
    expect(r).toMatchObject({ ok: true, games: 1 })
    expect(restoreBackup(r.data)).toBe(true)
    expect(everything()).toEqual(before)
  })

  it('never contain the sign-in or online seats, and restoring leaves them alone', () => {
    fill()
    save('session', 'secret-token')
    save('online:room1', 'secret-seat')
    const file = makeBackup()
    expect(file).not.toContain('secret')
    restoreBackup(readBackup(file).data)
    expect(load('session', null)).toBe('secret-token')
  })

  it('are refused when cut short, edited, foreign or too new', () => {
    fill()
    const file = makeBackup()
    expect(readBackup(file.slice(0, -20)).message).toMatch(/damaged/)
    expect(readBackup(file.replace('"rush":12', '"rush":99')).message).toMatch(/damaged/)
    expect(readBackup('{"hello":1}').message).toMatch(/not a Knightfall/)
    expect(readBackup('null').ok).toBe(false)
    expect(readBackup(JSON.stringify({ ...JSON.parse(file), version: 2 })).message).toMatch(/newer/)
  })

  it('are refused when a game cannot be replayed, and unknown fields are dropped', () => {
    expect(readBackup(forge({ pgn: '1. e4 e5 2. Ke5' })).ok).toBe(false)
    expect(readBackup(forge({ date: 'never' })).ok).toBe(false)
    const odd = readBackup(forge({ reason: { not: 'text' }, extra: 1 })).data.archive[0]
    expect(odd.reason).toBe('')
    expect(odd).not.toHaveProperty('extra')
  })

  it('leave out a saved game that can no longer be read instead of becoming useless', () => {
    save('archive', [GAME, { ...GAME, id: 'g2', pgn: 'not chess' }])
    expect(readBackup(makeBackup())).toMatchObject({ ok: true, games: 1 })
  })

  it('put everything back when the browser runs out of room', () => {
    fill()
    const before = everything()
    const big = { ...readBackup(makeBackup()).data, rush: 50 }
    const real = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key === 'knightfall:rush' && value === '50') throw new Error('QuotaExceededError')
      return real.call(this, key, value)
    })
    expect(restoreBackup(big)).toBe(false)
    spy.mockRestore()
    expect(everything()).toEqual(before)
  })
})

describe('the backup panel', () => {
  const pick = content => fireEvent.change(screen.getByLabelText('Restore backup'), { target: { files: [new File([content], 'b.json')] } })

  it('asks first, then restores and says so after the reload', async () => {
    fill()
    const file = makeBackup()
    localStorage.clear()
    const reload = vi.fn()
    const view = render(<BackupPanel reload={reload} />)
    pick(file)
    expect(await screen.findByText(/with 1 finished game\./)).toBeInTheDocument()
    expect(load('rush', null)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }))
    expect(load('rush', null)).toBe(12)
    expect(reload).toHaveBeenCalled()
    view.unmount()
    render(<BackupPanel />)
    expect(screen.getByRole('status')).toHaveTextContent('Your backup was restored.')
  })

  it('shows why a bad file was refused and changes nothing', async () => {
    fill()
    const before = everything()
    render(<BackupPanel />)
    pick('{"app":')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('damaged'))
    expect(everything()).toEqual(before)
  })
})
