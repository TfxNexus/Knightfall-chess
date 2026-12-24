import { useState } from 'react'
import { httpBase, session } from './account.js'

export function NameDialog({ server, current, onSaved, onClose }) {
  const [draft, setDraft] = useState(current)
  const [error, setError] = useState('')
  const save = async e => {
    e.preventDefault()
    const r = await fetch(`${httpBase(server)}/auth/me`, { method: 'PUT', headers: { Authorization: `Bearer ${session()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: draft }) }).catch(() => null)
    if (!r?.ok) return setError('Could not save that name.')
    onSaved((await r.json()).name)
    window.dispatchEvent(new Event('kf-profile'))
    onClose()
  }
  return (
    <div className="kf-modal-backdrop" onClick={onClose} onKeyDown={e => e.key === 'Escape' && onClose()}>
      <form className="kf-modal kf-namebox" role="dialog" aria-modal="true" aria-label="Change name" onClick={e => e.stopPropagation()} onSubmit={save}>
        <h2>Change name</h2>
        <p>Other players will see <b>{draft.trim() || '…'}</b></p>
        <input aria-label="Display name" maxLength={20} autoFocus value={draft} onChange={e => setDraft(e.target.value)} />
        <small>{draft.length}/20 characters</small>
        {error && <p role="alert">{error}</p>}
        <div className="kf-row end"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={!draft.trim()}>Save name</button></div>
      </form>
    </div>
  )
}
