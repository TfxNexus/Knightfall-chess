import { useEffect, useState } from 'react'
import { TimeControls } from '../ui/TimeControls.jsx'
import { save } from '../storage.js'
import { session } from './account.js'

const CLOSED = { 4001: 'Sign in to play rated games.', 4002: 'You are searching in another tab.' }

export function Queue({ server }) {
  const [tc, setTc] = useState('blitz-5')
  const [searching, setSearching] = useState(false)
  const [waited, setWaited] = useState(0)
  const [note, setNote] = useState('')
  const signedIn = !!session()

  useEffect(() => {
    if (!searching) return
    let done = false
    const ws = new WebSocket(`${server}/queue`)
    const timer = setInterval(() => setWaited(s => s + 1), 1000)
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', tc, session: session() }))
    ws.onmessage = e => {
      const msg = JSON.parse(e.data)
      if (msg.type !== 'matched') return
      save(`online:${msg.room}`, msg.token) // this is the seat in the new room
      window.location.hash = `online=${msg.room}`
    }
    ws.onclose = e => {
      if (done) return
      setSearching(false)
      setNote(CLOSED[e.code] || 'Lost the connection. Please try again.')
    }
    return () => { done = true; clearInterval(timer); ws.close() }
  }, [searching, server, tc])

  return (
    <div className="kf kf-online">
      <div className="kf-layout">
        <main className="kf-panel kf-queue">
          <div className="kf-setup">
            <h1>Rated game</h1>
            {!signedIn ? <p>Sign in from the home screen to play rated games.</p> : searching ? (
              <>
                <p role="status">Looking for an opponent near your rating. {waited}s</p>
                <button type="button" className="kf-start" onClick={() => setSearching(false)}>Cancel search</button>
              </>
            ) : (
              <>
                <TimeControls value={tc} onChange={setTc} timedOnly />
                <button type="button" className="kf-start" onClick={() => { setWaited(0); setNote(''); setSearching(true) }}>Find opponent</button>
              </>
            )}
            {note && <p role="alert">{note}</p>}
            <a className="kf-online-leave" href="#">Back</a>
          </div>
        </main>
      </div>
    </div>
  )
}
