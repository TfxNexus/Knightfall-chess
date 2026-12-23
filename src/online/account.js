// The browser's side of sign-in. The session token lives in localStorage, because the site and
// the server are on different domains.
import { load, save } from '../storage.js'
import { randomId } from './ids.js'

export const session = () => load('session', null)
// One token per room, so a reload or a dropped connection gets the same seat back.
export function seatToken(room) {
  const token = load(`online:${room}`, null) || randomId() + randomId()
  save(`online:${room}`, token)
  return token
}
export const signOut = () => { save('session', null); window.dispatchEvent(new Event('kf-session')) }
export const watchSession = changed => {
  window.addEventListener('kf-session', changed)
  return () => window.removeEventListener('kf-session', changed)
}
export const httpBase = server => server.replace(/^ws/, 'http')

export function signIn(server, provider) {
  const nonce = randomId()
  sessionStorage.setItem('kf-signin', nonce)
  const query = new URLSearchParams({ return: window.location.origin + window.location.pathname, nonce })
  window.location.assign(`${httpBase(server)}/auth/${provider}/login?${query}`)
}

// Picks up the token the server sent back in the address. It is only accepted if this tab asked
// for it, so a crafted link cannot sign you in to someone else's account.
export function captureSession() {
  if (!/^#(session|signin)=/.test(window.location.hash)) return
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.get('session') && hash.get('nonce') === sessionStorage.getItem('kf-signin')) save('session', hash.get('session'))
  else sessionStorage.setItem('kf-signin-failed', '1')
  sessionStorage.removeItem('kf-signin')
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}
