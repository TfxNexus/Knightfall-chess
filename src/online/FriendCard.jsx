import { useEffect, useRef, useState } from 'react'
import { TimeControls } from '../ui/TimeControls.jsx'
import { Icon } from '../ui/Icon.jsx'
import { load, save } from '../storage.js'
import { seatToken, session } from './account.js'
import { randomId } from './ids.js'

// The host waits here on the home screen; the board opens once the friend has joined.
export function FriendCard({ server }) {
  const [room, setRoom] = useState(() => load('invite', null))
  const [tc, setTc] = useState(null) // null until the server answers
  const [note, setNote] = useState('')
  const socket = useRef(null)

  useEffect(() => {
    if (!room) return
    const ws = new WebSocket(`${server}/room/${room}`)
    socket.current = ws
    let done = false
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', token: seatToken(room), session: session() || undefined }))
    ws.onmessage = e => {
      const msg = JSON.parse(e.data)
      if (msg.type !== 'state') return
      setTc(msg.tc)
      if (!msg.seated && !msg.opponent) return
      save('invite', null)
      window.location.hash = `online=${room}`
    }
    ws.onclose = () => { if (!done) setNote('Could not reach the game server. Cancel and try again.') }
    return () => { done = true; ws.close() }
  }, [server, room])

  const open = id => { save('invite', id); setRoom(id); setTc(null); setNote('') }
  if (!room) return <button type="button" className="kf-cta" onClick={() => open(randomId())}><Icon name="link" size={22} />Play a friend online</button>

  const url = `${window.location.origin}${window.location.pathname}#online=${room}`
  return (
    <section className="kf-rated" aria-label="Play a friend">
      <h2><Icon name="link" size={20} />Play a friend</h2>
      <p role="status"><i className="kf-spinner" />Send this link. The game opens when your friend joins.</p>
      <input readOnly aria-label="Invite link" value={url} onFocus={e => e.target.select()} />
      <button type="button" className="kf-start" onClick={() => navigator.clipboard.writeText(url).then(() => setNote('Link copied.'), () => setNote('Select the link and copy it.'))}><Icon name="copy" />Copy invite link</button>
      {tc && <TimeControls value={tc} onChange={id => socket.current.send(JSON.stringify({ type: 'tc', id }))} />}
      <button type="button" className="kf-linkbtn" onClick={() => open(null)}>Cancel</button>
      {note && <p>{note}</p>}
    </section>
  )
}
