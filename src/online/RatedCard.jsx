import { useEffect, useState, useSyncExternalStore } from 'react'
import { TimeControls } from '../ui/TimeControls.jsx'
import { Icon } from '../ui/Icon.jsx'
import { save } from '../storage.js'
import { session, watchSession } from './account.js'
import { SignInButtons } from './SignInButtons.jsx'

const CLOSED = { 4001: 'Sign in again to play rated games.', 4002: 'You are searching in another tab.' }

// Matchmaking on the home screen. Leaving the Play tab cancels a search.
export function RatedCard({ server }) {
  const signedIn = !!useSyncExternalStore(watchSession, session)
  const [tc, setTc] = useState('blitz-5')
  const [searching, setSearching] = useState(false)
  const [waited, setWaited] = useState(0)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!searching) return
    let done = false, opened = false
    const ws = new WebSocket(`${server}/queue`)
    const timer = setInterval(() => setWaited(s => s + 1), 1000)
    ws.onopen = () => (opened = true, ws.send(JSON.stringify({ type: 'join', tc, session: session() })))
    ws.onmessage = e => {
      const msg = JSON.parse(e.data)
      if (msg.type !== 'matched') return
      save(`online:${msg.room}`, msg.token) // this is the seat in the new room
      window.location.hash = `online=${msg.room}`
    }
    ws.onclose = e => {
      if (done) return
      setSearching(false)
      setNote(CLOSED[e.code] || (opened ? 'Lost the connection. Please try again.' : 'Could not reach the matchmaking server.'))
    }
    return () => { done = true; clearInterval(timer); ws.close() }
  }, [searching, server, tc])

  return (
    <section className="kf-rated" aria-label="Rated game">
      <h2><Icon name="bolt" size={20} />Rated game</h2>
      {!signedIn ? (
        <>
          <p>Sign in to get a rating and play people at your level.</p>
          <SignInButtons server={server} />
        </>
      ) : searching ? (
        <>
          <p role="status"><i className="kf-spinner" />Looking for an opponent. {waited}s</p>
          <button type="button" className="kf-daily" onClick={() => setSearching(false)}><Icon name="x" />Cancel search</button>
        </>
      ) : (
        <>
          <TimeControls value={tc} onChange={setTc} timedOnly />
          <button type="button" className="kf-start" onClick={() => { setWaited(0); setNote(''); setSearching(true) }}><Icon name="search" />Find opponent</button>
        </>
      )}
      {note && <p role="alert">{note}</p>}
    </section>
  )
}
