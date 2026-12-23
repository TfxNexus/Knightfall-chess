import { Icon } from '../ui/Icon.jsx'
import { useEffect, useState } from 'react'
import { httpBase, session, signOut } from './account.js'
import { Avatar } from './Avatar.jsx'
import { SignInButtons } from './SignInButtons.jsx'

export function AccountBar({ server }) {
  const [token, setToken] = useState(session)
  const [name, setName] = useState('')
  const [rating, setRating] = useState(null)
  const [picture, setPicture] = useState(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const changed = () => setVersion(v => v + 1)
    window.addEventListener('kf-profile', changed)
    return () => window.removeEventListener('kf-profile', changed)
  }, [])
  const [draft, setDraft] = useState(null) // the name being edited, or null
  const [failed] = useState(() => !!sessionStorage.getItem('kf-signin-failed'))
  const [note, setNote] = useState('')
  const [dialog, setDialog] = useState(failed ? 'Log in' : null) // the open dialog's title

  useEffect(() => { sessionStorage.removeItem('kf-signin-failed') }, [])

  const me = (options = {}) => fetch(`${httpBase(server)}/auth/me`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
  const leave = () => { signOut(); setToken(null); setName(''); setDraft(null) }

  useEffect(() => {
    if (!server || !token) return
    me().then(async r => {
      if (r.status === 401) leave()
      else if (r.ok) { const p = await r.json(); setName(p.name); setRating(p.rating); setPicture(p.picture) }
    }, () => setNote('Cannot reach the server.'))
  }, [server, token, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const rename = async () => {
    const r = await me({ method: 'PUT', body: JSON.stringify({ name: draft }) }).catch(() => null)
    if (!r?.ok) return setNote('Could not save that name.')
    setName((await r.json()).name)
    setDraft(null)
    setNote('')
  }

  if (!token || !server) {
    return (
      <div className="kf-account">
        <button type="button" className="primary" onClick={() => setDialog('Sign up')}><Icon name="user" />Sign up</button>
        <button type="button" onClick={() => setDialog('Log in')}><Icon name="login" />Log in</button>
        {dialog && (
          <div className="kf-modal-backdrop" onClick={() => setDialog(null)} onKeyDown={e => e.key === 'Escape' && setDialog(null)}>
            <div className="kf-modal" role="dialog" aria-modal="true" aria-label={dialog} onClick={e => e.stopPropagation()}>
              <h2>{dialog}</h2>
              {failed && <p role="alert">Sign-in did not finish. Please try again.</p>}
              <SignInButtons server={server} />
              <div className="kf-row end"><button type="button" autoFocus onClick={() => setDialog(null)}>Close</button></div>
            </div>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="kf-account">
      {draft === null
        ? <><Avatar name={name} picture={picture} />Signed in{name && ` as ${name}`}{rating ? ` (${rating})` : ''} <button type="button" disabled={!name} onClick={() => setDraft(name)}><Icon name="pencil" />Change name</button></>
        : (
          <form className="kf-row nowrap" onSubmit={e => { e.preventDefault(); rename() }} onKeyDown={e => e.key === 'Escape' && setDraft(null)}>
            <input aria-label="Display name" maxLength={20} autoFocus value={draft} onChange={e => setDraft(e.target.value)} />
            <button type="submit">Save name</button>
            <button type="button" onClick={() => setDraft(null)}>Cancel</button>
          </form>
        )}
      <button type="button" onClick={leave}><Icon name="logout" />Sign out</button> {note}
    </div>
  )
}
