// Sign-in with GitHub or Google (OAuth code flow). Sessions are HMAC-signed tokens, so the only
// thing stored is a player's chosen display name.
import { DEFAULT_POOL, POOLS } from '../src/online/rating.js'
const DAY = 24 * 60 * 60 * 1000
const enc = new TextEncoder()
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const hmac = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

export async function sign(data, secret, typ, ttl) {
  const body = b64(enc.encode(JSON.stringify({ ...data, typ, exp: Date.now() + ttl })))
  return `${body}.${b64(await crypto.subtle.sign('HMAC', await hmac(secret), enc.encode(body)))}`
}

// The token's data, or null if it is forged, expired or of another type.
export async function verify(token, secret, typ) {
  try {
    const [body, mac] = token.split('.')
    if (!secret || !(await crypto.subtle.verify('HMAC', await hmac(secret), unb64(mac), enc.encode(body)))) return null
    const data = JSON.parse(new TextDecoder().decode(unb64(body)))
    return data.typ === typ && data.exp > Date.now() ? data : null
  } catch { return null }
}

export const cleanName = name => (typeof name === 'string' ? name.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20) : '')

export const displayName = async (env, session) =>
  (await env.USERS.get(env.USERS.idFromName(session.sub)).getName()) || session.name

// Only a provider's https address or a small JPEG made by the app's own resizer.
export const cleanPicture = p => (typeof p === 'string' && (/^https:\/\/[^\s"']{1,400}$/.test(p) || (p.length < 40000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p))) ? p : null)

const publicId = (env, sub) => env.USERS.idFromName(sub).toString()
const userOf = (env, sub) => env.USERS.get(env.USERS.idFromName(sub))

const PROVIDERS = {
  github: {
    authorize: 'https://github.com/login/oauth/authorize',
    token: 'https://github.com/login/oauth/access_token',
    profile: 'https://api.github.com/user',
    scope: '',
    user: p => ({ id: p.id, name: p.name || p.login, picture: p.avatar_url }),
  },
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid profile', // no email: we do not need it
    extra: { prompt: 'select_account' }, // so signing out lets you pick another account
    user: p => ({ id: p.sub, name: p.name, picture: p.picture }),
  },
}

const keys = (env, p) => ({ id: env[`${p.toUpperCase()}_CLIENT_ID`], secret: env[`${p.toUpperCase()}_CLIENT_SECRET`] })
const enabled = env => Object.keys(PROVIDERS).filter(p => env.SESSION_SECRET && keys(env, p).id && keys(env, p).secret)
const allowed = (env, origin) => env.ALLOWED_ORIGINS.split(',').includes(origin)
const redirect = (location, cookie) => new Response(null, { status: 302, headers: { Location: location, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } })
const nonceCookie = (value, maxAge) => `kf_oauth=${value}; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`

async function login(url, env, provider) {
  let back
  try { back = new URL(url.searchParams.get('return')) } catch { return new Response('Bad return address', { status: 400 }) }
  const client = url.searchParams.get('nonce') || ''
  if (!allowed(env, back.origin) || !/^[a-z0-9]{8,40}$/.test(client)) return new Response('Forbidden', { status: 403 })
  const nonce = crypto.randomUUID()
  const state = await sign({ back: back.origin + back.pathname, nonce, client }, env.SESSION_SECRET, 'state', 10 * 60 * 1000)
  const to = new URL(PROVIDERS[provider].authorize)
  to.search = new URLSearchParams({ client_id: keys(env, provider).id, redirect_uri: `${url.origin}/auth/${provider}/callback`, response_type: 'code', scope: PROVIDERS[provider].scope, state, ...PROVIDERS[provider].extra })
  return redirect(to.href, nonceCookie(nonce, 600))
}

async function callback(request, url, env, provider) {
  const state = await verify(url.searchParams.get('state') || '', env.SESSION_SECRET, 'state')
  // the cookie ties this answer to the browser that asked
  if (!state || !request.headers.get('Cookie')?.includes(`kf_oauth=${state.nonce}`)) return new Response('Sign-in expired. Please try again.', { status: 400 })
  const done = hash => redirect(`${state.back}#${new URLSearchParams(hash)}`, nonceCookie('', 0))
  const config = PROVIDERS[provider]
  const code = url.searchParams.get('code')
  if (!code) return done({ signin: 'failed' })
  // a provider that is down or answers with something unreadable counts as a failed sign-in
  let user
  try {
    const tokens = await (await fetch(config.token, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: keys(env, provider).id, client_secret: keys(env, provider).secret, code, redirect_uri: `${url.origin}/auth/${provider}/callback`, grant_type: 'authorization_code' }).toString(),
    })).json()
    if (!tokens.access_token) return done({ signin: 'failed' })
    const res = await fetch(config.profile, { headers: { Authorization: `Bearer ${tokens.access_token}`, 'User-Agent': 'knightfall-chess', Accept: 'application/json' } })
    if (!res.ok) return done({ signin: 'failed' })
    user = config.user(await res.json())
  } catch { return done({ signin: 'failed' }) }
  if (!user.id) return done({ signin: 'failed' })
  const session = await sign({ sub: `${provider}:${user.id}`, name: cleanName(user.name) || 'Player', picture: cleanPicture(user.picture) }, env.SESSION_SECRET, 'session', 30 * DAY)
  return done({ session, nonce: state.client })
}

export async function handleAuth(request, env) {
  const url = new URL(request.url)
  const [, , first, step] = url.pathname.split('/')
  if (enabled(env).includes(first)) {
    if (step === 'login') return login(url, env, first)
    if (step === 'callback') return callback(request, url, env, first)
  }

  const origin = request.headers.get('Origin')
  if (!allowed(env, origin)) return new Response('Forbidden', { status: 403 })
  const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT', 'Cache-Control': 'no-store', Vary: 'Origin' }
  const json = (body, status = 200) => Response.json(body, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (first === 'config') return json({ providers: enabled(env) })
  if (first === 'leaderboard') {
    const pool = POOLS.includes(url.searchParams.get('pool')) ? url.searchParams.get('pool') : DEFAULT_POOL
    const top = await env.LEADERBOARD.get(env.LEADERBOARD.idFromName('main')).top(pool)
    // account ids stay on the server; names and pictures are read fresh
    return json({ pool, players: await Promise.all(top.map(async p => {
      const profile = await userOf(env, p.sub).getProfile()
      return { id: publicId(env, p.sub), name: profile?.name || p.name, picture: profile?.picture || null, rating: p.rating, provisional: !!p.provisional }
    })) })
  }
  if (first === 'profile') {
    // anyone may look: the address is an opaque id, never the provider's account number
    if (!/^[a-f0-9]{64}$/.test(step || '')) return json({ error: 'Not found' }, 404)
    let profile = null
    try { profile = await env.USERS.get(env.USERS.idFromString(step)).getProfile() } catch { /* not one of our ids */ }
    return profile ? json(profile) : json({ error: 'Not found' }, 404)
  }
  if (first !== 'me' && first !== 'history') return json({ error: 'Not found' }, 404)

  const session = await verify(request.headers.get('Authorization')?.replace('Bearer ', '') || '', env.SESSION_SECRET, 'session')
  if (!session) return json({ error: 'Signed out' }, 401)
  if (first === 'history') return json({ games: await env.USERS.get(env.USERS.idFromName(session.sub)).getGames() })
  if (request.method === 'PUT') {
    const body = await request.json().catch(() => null)
    if (body && typeof body === 'object' && 'picture' in body) {
      // null goes back to the Google or GitHub picture
      if (body.picture !== null && !cleanPicture(body.picture)?.startsWith('data:')) return json({ error: 'That picture cannot be used' }, 400)
      await userOf(env, session.sub).setPicture(body.picture)
    } else {
      const name = cleanName(body?.name)
      if (!name) return json({ error: 'Enter a name' }, 400)
      await userOf(env, session.sub).setName(name)
    }
  }
  const { rating, pool, ratings } = (await userOf(env, session.sub).ratingView?.()) || {}
  const profile = await userOf(env, session.sub).seen?.({ name: session.name, picture: session.picture })
  return json({ id: session.sub, pid: publicId(env, session.sub), picture: profile?.picture, name: await displayName(env, session), rating, pool, ratings })
}
