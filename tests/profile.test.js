// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { cleanPicture } from '../server/auth.js'
import { User } from '../server/worker.js'

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env } } }))

describe('profiles', () => {
  it('starts from the sign-in picture, takes a custom one and goes back', async () => {
    const data = new Map()
    const storage = { get: async k => data.get(k), put: async (k, v) => data.set(k, v), delete: async k => data.delete(k) }
    const user = new User({ storage }, {})
    expect(await user.getProfile()).toBeNull()
    await user.seen({ name: 'Ann', picture: 'https://example.com/a.png' })
    await user.setPicture('data:image/jpeg;base64,abcd')
    expect((await user.getProfile()).picture).toBe('data:image/jpeg;base64,abcd')
    await user.setPicture(null)
    expect((await user.getProfile()).picture).toBe('https://example.com/a.png')
  })

  it('refuses unsafe or oversized pictures', () => {
    for (const bad of ['javascript:alert(1)', 'data:image/svg+xml;base64,abcd', `data:image/jpeg;base64,${'a'.repeat(50000)}`]) expect(cleanPicture(bad)).toBeNull()
  })
})
