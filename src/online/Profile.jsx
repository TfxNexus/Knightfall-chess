import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../ui/Icon.jsx'
import { Avatar } from './Avatar.jsx'
import { httpBase, session, watchSession } from './account.js'
import { SignInButtons } from './SignInButtons.jsx'
import { resizePicture } from './picture.js'
import { useProfile } from './useProfile.js'

const RESULT = { 1: 'Won', 0.5: 'Drew', 0: 'Lost' }

// One player's page. Clicking an opponent in their games opens that player.
function ProfileView({ server, id, version, children }) {
  const [shown, setShown] = useState(id)
  const p = useProfile(server, shown, version)
  if (!p) return <p className="kf-note">{p === null ? 'This profile is not available.' : 'Loading…'}</p>
  return (
    <div className="kf-profile">
      <div className="kf-profile-head">
        <Avatar name={p.name} picture={p.picture} size={88} />
        <h2>{p.name}</h2>
        <p className="kf-note">Playing since {new Date(p.since).toLocaleDateString()}</p>
      </div>
      {shown === id && children?.(p)}
      <div className="kf-tiles">
        <div><b>{p.rating}</b><span>Rating</span></div>
        <div className="win"><b>{p.totals.w}</b><span>Wins</span></div>
        <div><b>{p.totals.l} / {p.totals.d}</b><span>Losses / draws</span></div>
      </div>
      <h3><Icon name="clock" />Recent games</h3>
      {p.games.length ? (
        <ul className="kf-archive">
          {p.games.map(g => (
            <li key={g.id}>
              <span className={`kf-chip ${g.score === 1 ? 'w' : g.score === 0 ? 'l' : ''}`} title={RESULT[g.score]}>{RESULT[g.score][0]}</span>
              <span className="kf-archive-main">
                {g.opponentId ? <button type="button" className="link" onClick={() => setShown(g.opponentId)}>{g.opponent}</button> : <b>{g.opponent}</b>}
                <small>{new Date(g.at).toLocaleDateString()}</small>
              </span>
              <span className="kf-score">{g.rated ? `${g.delta > 0 ? '+' : ''}${g.delta}` : 'Unrated'}</span>
            </li>
          ))}
        </ul>
      ) : <p className="kf-note">No online games yet.</p>}
    </div>
  )
}

export function ProfileModal({ server, id, onClose }) {
  return (
    <div className="kf-modal-backdrop" onClick={onClose} onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="kf-modal kf-profile-modal" role="dialog" aria-modal="true" aria-label="Player profile" onClick={e => e.stopPropagation()}>
        <ProfileView key={id} server={server} id={id} />
        <button type="button" autoFocus className="kf-linkbtn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

// The Profile tab: your own page, where the picture can be changed.
export function MyProfile({ server }) {
  const token = useSyncExternalStore(watchSession, session)
  const [id, setId] = useState(null)
  const [version, setVersion] = useState(0)
  const [note, setNote] = useState('')
  const me = (options = {}) => fetch(`${httpBase(server)}/auth/me`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })

  useEffect(() => {
    if (token) me().then(r => (r.ok ? r.json() : null)).then(d => d ? setId(d.pid) : setNote('Sign out and sign in again.'), () => setNote('Cannot reach the server.'))
  }, [server, token]) // eslint-disable-line react-hooks/exhaustive-deps

  const change = async file => {
    try {
      const picture = file ? await resizePicture(file) : null
      if (!(await me({ method: 'PUT', body: JSON.stringify({ picture }) })).ok) throw new Error()
      setNote('Picture saved.')
      setVersion(v => v + 1)
      window.dispatchEvent(new Event('kf-profile'))
    } catch { setNote('Could not use that picture.') }
  }

  if (!token) return <div className="kf-stats"><p>Sign in to get a profile. Your name and picture will be visible to other players.</p><SignInButtons server={server} /></div>
  return (
    <div className="kf-stats">
      {id ? (
        <ProfileView server={server} id={id} version={version}>
          {p => (
            <div className="kf-row center">
              <label className="kf-upload"><Icon name="upload" />Change picture<input type="file" accept="image/*" onChange={e => e.target.files[0] && change(e.target.files[0])} /></label>
              {p.custom && <button type="button" onClick={() => change(null)}>Use sign-in picture</button>}
            </div>
          )}
        </ProfileView>
      ) : !note && <p className="kf-note">Loading…</p>}
      {note && <p className="kf-note" role="status">{note}</p>}
    </div>
  )
}
