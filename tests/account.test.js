import { describe, it, expect, afterEach } from 'vitest'
import { captureSession, session } from '../src/online/account.js'

afterEach(() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '' })

describe('returning from sign-in', () => {
  it('accepts a token this tab asked for and clears the address', () => {
    sessionStorage.setItem('kf-signin', 'mine')
    window.location.hash = '#session=abc&nonce=mine'
    captureSession()
    expect(session()).toBe('abc')
    expect(window.location.hash).toBe('')
  })

  it('ignores a token from a link nobody asked for', () => {
    window.location.hash = '#session=theirs&nonce=guess'
    captureSession()
    expect(session()).toBeNull()
  })
})
