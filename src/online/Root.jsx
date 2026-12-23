import { useEffect, useState } from 'react'
import ChessApp from '../ChessApp.jsx'
import { OnlineGame } from './OnlineGame.jsx'
import { FriendCard } from './FriendCard.jsx'
import { MyProfile } from './Profile.jsx'
import { Community } from './Community.jsx'
import { RatedCard } from './RatedCard.jsx'
import { AccountBar } from './AccountBar.jsx'
import { captureSession } from './account.js'
import { randomId } from './ids.js'

// "#online" starts a new room, "#online=<id>" joins one. Without a server address (or with any
// other hash) this is the normal app.
export function Root({ server = import.meta.env.VITE_ONLINE_URL }) {
  // the sign-in token is taken out of the address before anything else reads it
  const [hash, setHash] = useState(() => { captureSession(); return window.location.hash })
  useEffect(() => {
    const read = () => setHash(window.location.hash)
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const room = hash.match(/^#online=([a-z0-9]{12})$/)?.[1]
  useEffect(() => {
    if (server && hash === '#online') window.location.replace(`#online=${randomId()}`)
  }, [server, hash])

  if (server && room) return <OnlineGame key={room} server={server} room={room} />
  return <ChessApp friend={server && <FriendCard server={server} />} community={server && <Community server={server} />} profile={server && <MyProfile server={server} />} rated={server && <RatedCard server={server} />} account={<AccountBar server={server} />} />
}
