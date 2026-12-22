import { useEffect, useState } from 'react'
import { httpBase, session, signIn, signOut } from './account.js'

const LABELS = { github: 'GitHub', google: 'Google' }

export function AccountBar({ server }) {
  const [providers, setProviders] = useState([])
  const [token, setToken] = useState(session)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState(null) // the name being edited, or null
  const [failed] = useState(() => !!sessionStorage.getItem('kf-signin-failed'))
  const [note, setNote] = useState('')
  const [dialog, setDialog] = useState(failed ? 'Log in' : null) // the open dialog's title
  const framed = window.self !== window.top // sign-in pages refuse to load inside another site

  useEffect(() => { sessionStorage.removeItem('kf-signin-failed') }, [])

  useEffect(() => {
    if (!server) return
    fetch(`${httpBase(server)}/auth/config`).then(r => r.json()).then(c => setProviders(c.providers), () => {})
  }, [server])

  const me = (options = {}) => fetch(`${httpBase(server)}/auth/me`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
  const leave = () => { signOut(); setToken(null); setName(''); setDraft(null) }

  useEffect(() => {
    if (!server || !token) return
    me().then(async r => {
      if (r.status === 401) leave()
      else if (r.ok) setName((await r.json()).name)
    }, () => setNote('Cannot reach the server.'))
  }, [server, token]) // eslint-disable-line react-hooks/exhaustive-deps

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
        <button type="button" className="primary" onClick={() => setDialog('Sign up')}>Sign up</button>
        <button type="button" onClick={() => setDialog('Log in')}>Log in</button>
        {dialog && (
          <div className="kf-modal-backdrop" onClick={() => setDialog(null)} onKeyDown={e => e.key === 'Escape' && setDialog(null)}>
            <div className="kf-modal" role="dialog" aria-modal="true" aria-label={dialog} onClick={e => e.stopPropagation()}>
              <h2>{dialog}</h2>
              {failed && <p role="alert">Sign-in did not finish. Please try again.</p>}
              {!providers.length
                ? <p>Sign-in is not available right now. You can still play without an account.</p>
                : framed
                  ? <p><a href={window.location.href} target="_blank" rel="noreferrer">Open in a new tab to sign in</a></p>
                  : providers.map(p => <button key={p} type="button" className="kf-provider" onClick={() => signIn(server, p)}>Continue with {LABELS[p]}</button>)}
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
        ? <>Signed in{name && ` as ${name}`} <button type="button" disabled={!name} onClick={() => setDraft(name)}>Change name</button></>
        : <><input aria-label="Display name" maxLength={20} value={draft} onChange={e => setDraft(e.target.value)} /> <button type="button" onClick={rename}>Save name</button></>}
      <button type="button" onClick={leave}>Sign out</button> {note}
    </div>
  )
}
