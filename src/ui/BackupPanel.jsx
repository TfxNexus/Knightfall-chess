import { useEffect, useState } from 'react'
import { Icon } from './Icon.jsx'
import { ConfirmDialog } from './Dialogs.jsx'
import { makeBackup, readBackup, restoreBackup } from '../backup.js'
import { dateKey } from '../puzzles/puzzles.js'
import { download } from '../download.js'

const DONE = 'kf-restored' // survives the reload that follows a restore

export function BackupPanel({ reload = () => window.location.reload() }) {
  const [found, setFound] = useState(null) // a checked backup waiting for a yes
  const [error, setError] = useState('')
  const [note, setNote] = useState(() => (sessionStorage.getItem(DONE) ? 'Your backup was restored.' : ''))
  useEffect(() => { sessionStorage.removeItem(DONE) }, [])

  const choose = async e => {
    const file = e.target.files[0]
    e.target.value = '' // so the same file can be picked again
    if (!file) return
    setError('')
    setNote('')
    const r = readBackup(await file.text())
    if (r.ok) setFound(r); else setError(r.message)
  }
  const restore = () => {
    const ok = restoreBackup(found.data)
    setFound(null)
    if (!ok) { setError('There is not enough storage in this browser, so nothing was changed.'); return }
    sessionStorage.setItem(DONE, '1')
    reload()
  }

  return (
    <>
      <h3><Icon name="download" />Backup</h3>
      <p className="kf-note">Your games, stats, puzzle progress and settings live only in this browser. Save them to a file to move them or keep them safe. Your sign-in is not included.</p>
      <div className="kf-row">
        <button type="button" onClick={() => { setError(''); download(`knightfall-backup-${dateKey()}.json`, makeBackup(), 'application/json'); setNote('Backup file saved.') }}><Icon name="download" />Save backup</button>
        <label className="kf-upload"><Icon name="upload" />Restore backup<input type="file" accept=".json,application/json" onChange={choose} /></label>
      </div>
      {error && <p className="kf-error" role="alert">{error}</p>}
      {note && <p className="kf-note" role="status">{note}</p>}
      {found && (
        <ConfirmDialog
          danger title="Restore this backup?" confirmLabel="Restore"
          body={`It was saved on ${new Date(found.savedAt).toLocaleDateString()} with ${found.games} finished ${found.games === 1 ? 'game' : 'games'}. It replaces the games, stats, puzzle progress and settings in this browser.`}
          onCancel={() => setFound(null)} onConfirm={restore}
        />
      )}
    </>
  )
}
