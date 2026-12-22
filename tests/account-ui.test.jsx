import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { AccountBar } from '../src/online/AccountBar.jsx'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); sessionStorage.clear() })

describe('log in and sign up', () => {
  it('says sign-in is unavailable when there is no server', () => {
    render(<AccountBar />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(screen.getByRole('dialog').textContent).toContain('not available')
  })

  it('offers Google, and reports a sign-in that failed', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ providers: ['google'] }))
    sessionStorage.setItem('kf-signin-failed', '1')
    render(<AccountBar server="ws://server.example" />)
    expect(screen.getByRole('alert').textContent).toContain('did not finish')
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy()
  })
})
