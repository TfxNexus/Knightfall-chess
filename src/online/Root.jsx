import { useEffect, useState } from 'react'
import ChessApp from '../ChessApp.jsx'
import { OnlineGame } from './OnlineGame.jsx'

const newRoomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join('')

// "#online" starts a new room, "#online=<id>" joins one. Without a server address (or with any
// other hash) this is the normal app.
export function Root({ server = import.meta.env.VITE_ONLINE_URL }) {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const read = () => setHash(window.location.hash)
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const room = hash.match(/^#online=([a-z0-9]{12})$/)?.[1]
  useEffect(() => {
    if (server && hash === '#online') window.location.replace(`#online=${newRoomId()}`)
  }, [server, hash])

  if (server && room) return <OnlineGame key={room} server={server} room={room} />
  return (
    <>
      {server && <p className="kf-online-link"><a href="#online">Play a friend online</a></p>}
      <ChessApp />
    </>
  )
}
