import { useEffect, useState } from 'react'

// One address per page: #play, #games, #games/<id>, #stats and so on. Hashes need no server setup,
// and share, room and sign-in hashes are left to the code that owns them.
const PAGES = ['play', 'puzzles', 'train', 'games', 'stats', 'profile', 'settings', 'engine']

function read() {
  const [tab, id] = window.location.hash.slice(1).split('/')
  return PAGES.includes(tab) ? { tab, id: id ? decodeURIComponent(id) : null } : { tab: 'play', id: null }
}

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const sync = () => setRoute(read())
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync) }
  }, [])
  const go = (tab, id = null) => {
    window.history.pushState(null, '', `#${tab}${id ? `/${encodeURIComponent(id)}` : ''}`)
    setRoute({ tab, id })
  }
  return [route, go]
}
