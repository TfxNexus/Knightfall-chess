import { useEffect, useState } from 'react'
import { httpBase, session, signIn, signOut } from './account.js'

const LABELS = { github: 'GitHub', google: 'Google' }
const LOGOS = {
  github: [['currentColor', 'M12 1.500a10.500 10.500 0 00-3.300 20.500c.500.100.700-.200.700-.500v-1.800c-2.900.600-3.500-1.400-3.500-1.400-.500-1.200-1.200-1.500-1.200-1.500-1-.700.100-.600.100-.600 1 .100 1.600 1.100 1.600 1.100.900 1.600 2.400 1.100 3 .900.100-.700.400-1.100.700-1.400-2.300-.300-4.800-1.200-4.800-5.200 0-1.100.400-2.100 1.100-2.800-.100-.300-.500-1.300.100-2.800 0 0 .900-.300 2.900 1.100a10 10 0 015.200 0c2-1.400 2.900-1.100 2.900-1.100.600 1.500.200 2.500.100 2.800.700.700 1.100 1.700 1.100 2.800 0 4-2.500 4.900-4.800 5.200.400.300.700 1 .700 2v2.900c0 .300.200.600.700.500A10.500 10.500 0 0012 1.500z']],
  google: [
    ['#4285F4', 'M22.500 12.200c0-.700-.100-1.400-.200-2H12v4h5.900a5 5 0 01-2.200 3.300v2.700h3.600c2.100-1.900 3.200-4.700 3.200-8z'],
    ['#34A853', 'M12 23c3 0 5.500-1 7.300-2.800l-3.600-2.700c-1 .700-2.300 1.100-3.700 1.100-2.900 0-5.300-1.900-6.200-4.500H2.100v2.800A11 11 0 0012 23z'],
    ['#FBBC05', 'M5.800 14.100a6.600 6.600 0 010-4.200V7.100H2.100a11 11 0 000 9.800z'],
    ['#EA4335', 'M12 5.400c1.600 0 3 .600 4.200 1.600l3.100-3.100A11 11 0 002.100 7.100l3.700 2.800C6.700 7.300 9.100 5.400 12 5.400z'],
  ],
}
const Logo = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    {LOGOS[name]?.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
  </svg>
)

export function AccountBar({ server }) {
  const [providers, setProviders] = useState([])
  const [token, setToken] = useState(session)
  const [name, setName] = useState('')
  const [rating, setRating] = useState(null)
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
      else if (r.ok) { const p = await r.json(); setName(p.name); setRating(p.rating) }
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
                  : providers.map(p => <button key={p} type="button" className="kf-provider" onClick={() => signIn(server, p)}><Logo name={p} />Continue with {LABELS[p]}</button>)}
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
        ? <>Signed in{name && ` as ${name}`}{rating ? ` (${rating})` : ''} <button type="button" disabled={!name} onClick={() => setDraft(name)}>Change name</button></>
        : <><input aria-label="Display name" maxLength={20} value={draft} onChange={e => setDraft(e.target.value)} /> <button type="button" onClick={rename}>Save name</button></>}
      <button type="button" onClick={leave}>Sign out</button> {note}
    </div>
  )
}
