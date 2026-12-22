import { useEffect, useState } from 'react'
import { httpBase, session, signIn, signOut } from './account.js'

const LABELS = { github: 'GitHub', google: 'Google' }

export function AccountBar({ server }) {
  const [providers, setProviders] = useState([])
  const [token, setToken] = useState(session)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState(null) // the name being edited, or null
  const [note, setNote] = useState('')
  const framed = window.self !== window.top // sign-in pages refuse to load inside another site

  useEffect(() => {
    fetch(`${httpBase(server)}/auth/config`).then(r => r.json()).then(c => setProviders(c.providers), () => {})
  }, [server])

  const me = (options = {}) => fetch(`${httpBase(server)}/auth/me`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
  const leave = () => { signOut(); setToken(null); setName(''); setDraft(null) }

  useEffect(() => {
    if (!token) return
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

  if (!token) {
    if (!providers.length) return null
    if (framed) return <p className="kf-account"><a href={window.location.href} target="_blank" rel="noreferrer">Open in a new tab to sign in</a></p>
    return (
      <p className="kf-account">
        {providers.map(p => <button key={p} type="button" onClick={() => signIn(server, p)}>Sign in with {LABELS[p]}</button>)}
      </p>
    )
  }
  return (
    <p className="kf-account">
      {draft === null
        ? <>Signed in{name && ` as ${name}`} <button type="button" disabled={!name} onClick={() => setDraft(name)}>Change name</button></>
        : <><input aria-label="Display name" maxLength={20} value={draft} onChange={e => setDraft(e.target.value)} /> <button type="button" onClick={rename}>Save name</button></>}
      <button type="button" onClick={leave}>Sign out</button> {note}
    </p>
  )
}
