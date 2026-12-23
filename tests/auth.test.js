// @vitest-environment node
import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanName, handleAuth, sign, verify } from '../server/auth.js'

const names = new Map()
const env = {
  SESSION_SECRET: 'test-secret', GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'shh',
  GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gshh',
  ALLOWED_ORIGINS: 'https://site.example',
  USERS: { idFromName: id => id, get: id => ({ getName: async () => names.get(id), setName: async n => names.set(id, n) }) },
}
const call = (path, init) => handleAuth(new Request(`https://server.example${path}`, init), env)
const login = () => call('/auth/github/login?return=https://site.example/&nonce=abcdefgh1234')

afterEach(() => { vi.unstubAllGlobals(); names.clear() })

describe('session tokens', () => {
  it('rejects a forged, expired or wrong-type token', async () => {
    const token = await sign({ sub: 'a' }, 's', 'session', 1000)
    expect((await verify(token, 's', 'session')).sub).toBe('a')
    expect(await verify(token, 'other', 'session')).toBeNull()
    expect(await verify(token, 's', 'state')).toBeNull()
    expect(await verify(await sign({}, 's', 'session', -1), 's', 'session')).toBeNull()
    expect(cleanName('  a\u0000  b  ')).toBe('a b')
  })
})

describe('sign-in', () => {
  it('lists only configured providers and refuses other return sites', async () => {
    const config = await call('/auth/config', { headers: { Origin: 'https://site.example' } })
    expect(await config.json()).toEqual({ providers: ['github', 'google'] })
    expect((await call('/auth/github/login?return=https://evil.example/&nonce=abcdefgh1234')).status).toBe(403)
  })

  it('signs a player in, then lets them rename themselves', async () => {
    const start = await login()
    const state = new URL(start.headers.get('Location')).searchParams.get('state')
    const Cookie = start.headers.get('Set-Cookie').split(';')[0]
    expect((await call(`/auth/github/callback?code=c&state=${state}`)).status).toBe(400) // no cookie

    vi.stubGlobal('fetch', async url => Response.json(String(url).includes('access_token') ? { access_token: 't' } : { id: 7, login: 'octo' }))
    const end = await call(`/auth/github/callback?code=c&state=${state}`, { headers: { Cookie } })
    const hash = new URLSearchParams(new URL(end.headers.get('Location')).hash.slice(1))
    expect(hash.get('nonce')).toBe('abcdefgh1234')

    const headers = { Origin: 'https://site.example', Authorization: `Bearer ${hash.get('session')}` }
    expect(await (await call('/auth/me', { headers })).json()).toMatchObject({ id: 'github:7', name: 'octo' })
    await call('/auth/me', { method: 'PUT', headers, body: JSON.stringify({ name: 'Knight' }) })
    expect((await (await call('/auth/me', { headers })).json()).name).toBe('Knight')
  })

  it('signs a player in with Google, and fails cleanly when Google is unreachable', async () => {
    const start = await call('/auth/google/login?return=https://site.example/&nonce=abcdefgh1234')
    const to = new URL(start.headers.get('Location'))
    expect(to.hostname).toBe('accounts.google.com')
    expect(to.searchParams.get('prompt')).toBe('select_account')
    const path = `/auth/google/callback?code=c&state=${to.searchParams.get('state')}`
    const init = { headers: { Cookie: start.headers.get('Set-Cookie').split(';')[0] } }
    const result = async () => new URLSearchParams(new URL((await call(path, init)).headers.get('Location')).hash.slice(1))

    vi.stubGlobal('fetch', async url => Response.json(String(url).includes('/token') ? { access_token: 't' } : { sub: '42', name: 'Gina' }))
    const token = (await result()).get('session')
    expect(await verify(token, 'test-secret', 'session')).toMatchObject({ sub: 'google:42', name: 'Gina' })

    vi.stubGlobal('fetch', async () => { throw new Error('down') })
    expect((await result()).get('signin')).toBe('failed')
  })
})
