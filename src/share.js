// Share links: the game's PGN is packed into the URL hash as base64url, so anyone can open the
// exact game with no server involved. Only a "#pgn=" hash is ever touched, so a host page that
// embeds the app keeps its own hashes.
const PREFIX = '#pgn='
const KEEP_TAGS = new Set(['White', 'Black', 'Result', 'FEN', 'SetUp', 'ECO', 'Opening'])

// Tags such as Event, Site and Date add length but no information, so they are dropped.
export function compactPgn(pgn) {
  return pgn.replace(/^\[(\w+)\s+"[^"]*"\]\n?/gm, (tag, name) => (KEEP_TAGS.has(name) ? tag : ''))
}

export function encodePgn(pgn) {
  const bytes = new TextEncoder().encode(compactPgn(pgn))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodePgn(token) {
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export function shareUrl(pgn, loc = window.location) {
  return `${loc.origin}${loc.pathname}${loc.search}${PREFIX}${encodePgn(pgn)}`
}

// null when the hash is not a share link, { pgn } when it is, { error } when it is unreadable.
export function readShareHash(hash) {
  if (!hash || !hash.startsWith(PREFIX)) return null
  try {
    const pgn = decodePgn(hash.slice(PREFIX.length))
    return pgn.trim() ? { pgn } : { error: true }
  } catch {
    return { error: true }
  }
}

// Chat apps and some browsers truncate very long URLs.
export const LONG_LINK = 2000
