import { useState } from 'react'
import { replaySvg } from '../replayFile.js'
import { MiniBoard } from './MiniBoard.jsx'
import { Icon } from './Icon.jsx'
import { resultBadge } from './format.js'
import { levelById } from '../engine/levels.js'
import { shareUrl, LONG_LINK } from '../share.js'

function download(name, text, type = 'application/x-chess-pgn') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function copy(text, notify, label) {
  try {
    await navigator.clipboard.writeText(text)
    notify(`${label} copied`)
  } catch {
    notify('Copy was blocked by the browser')
  }
}

export function GamesPanel({ archive, game, session, onWatch, onReview, onDelete, onClear, onImportPgn, onImportFen, onEditor, notify }) {
  const [pgn, setPgn] = useState('')
  const [fen, setFen] = useState('')
  const [pgnError, setPgnError] = useState('')
  const [fenError, setFenError] = useState('')

  const sessionPgn = () => game.pgn(session ? { White: session.names.w, Black: session.names.b } : {})
  const hasGame = game.history.length > 0

  const copyShareLink = async () => {
    const url = shareUrl(sessionPgn())
    try {
      await navigator.clipboard.writeText(url)
      notify(url.length > LONG_LINK ? 'Share link copied. It is long, so some apps may cut it off.' : 'Share link copied')
    } catch {
      notify('Copy was blocked by the browser')
    }
  }

  return (
    <div className="kf-games">
      <section>
        <h3><Icon name="play" />Current game</h3>
        <div className="kf-row">
          <button type="button" disabled={!hasGame} onClick={() => copy(sessionPgn(), notify, 'PGN')}><Icon name="copy" /> Copy PGN</button>
          <button type="button" disabled={!hasGame} onClick={() => download('knightfall-game.pgn', sessionPgn())}><Icon name="download" /> Download</button>
          <button type="button" disabled={!hasGame} onClick={copyShareLink}><Icon name="link" /> Share link</button>
          {onEditor && <button type="button" onClick={onEditor}><Icon name="hand" /> Edit position</button>}
          <button type="button" onClick={() => copy(game.fen, notify, 'FEN')}><Icon name="copy" /> Copy FEN</button>
        </div>
      </section>

      <section>
        <h3><Icon name="search" />Analysis board</h3>
        <label className="kf-label" htmlFor="kf-fen">Start from a FEN position</label>
        <div className="kf-row nowrap">
          <input id="kf-fen" value={fen} onChange={e => { setFen(e.target.value); setFenError('') }} placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" spellCheck="false" />
          <button type="button" disabled={!fen.trim()} onClick={() => { const r = onImportFen(fen); if (!r.ok) setFenError(r.error) }}><Icon name="upload" />Load</button>
        </div>
        {fenError && <p className="kf-error" role="alert">{fenError}</p>}

        <label className="kf-label" htmlFor="kf-pgn">Paste a PGN</label>
        <textarea id="kf-pgn" rows="4" value={pgn} onChange={e => { setPgn(e.target.value); setPgnError('') }} placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..." spellCheck="false" />
        <div className="kf-row">
          <button type="button" disabled={!pgn.trim()} onClick={() => { const r = onImportPgn(pgn); if (!r.ok) setPgnError(r.error) }}><Icon name="upload" />Load PGN</button>
        </div>
        {pgnError && <p className="kf-error" role="alert">{pgnError}</p>}
      </section>

      <section>
        <div className="kf-sechead">
          <h3><Icon name="clock" />Finished games</h3>
          {archive.length > 0 && <button type="button" className="link" onClick={onClear}>Clear all</button>}
        </div>
        {archive.length === 0 && <p className="kf-empty">Games you finish are saved on this device so you can review them later.</p>}
        <ul className="kf-archive">
          {archive.map(a => {
            const badge = resultBadge(a.result) // pass and play has no "you", so show the score
            const humanWhite = a.white === 'You'
            const humanBlack = a.black === 'You'
            const outcome = a.mode === 'local' ? 'n' : a.result === '1/2-1/2' ? 'd' : (a.result === '1-0') === humanWhite && (humanWhite || humanBlack) ? 'w' : 'l'
            return (
              <li key={a.id}>
                <MiniBoard pgn={a.pgn} flipped={humanBlack} />
                <span className={`kf-chip ${outcome}`} title={a.result}>{a.mode !== 'local' ? (outcome === 'w' ? 'W' : outcome === 'l' ? 'L' : 'D') : badge}</span>
                <div className="kf-archive-main">
                  <b>{a.mode === 'computer' ? `vs Computer (${levelById(a.level).name})` : a.mode === 'online' ? 'Online game' : 'Pass and play'}</b>
                  <small>{new Date(a.date).toLocaleDateString()} · {Math.ceil(a.plies / 2)} moves · {a.reason}</small>
                </div>
                <button type="button" onClick={() => onWatch(a.id)}><Icon name="play" />Watch</button>
                <button type="button" onClick={() => { try { download('knightfall-replay.svg', replaySvg(a.pgn), 'image/svg+xml') } catch { notify('That game could not be read') } }}><Icon name="download" />Replay file</button>
                <button type="button" onClick={() => onReview(a.id)}><Icon name="search" />Review</button>
                <button type="button" className="icon" aria-label="Delete game" onClick={() => onDelete(a.id)}><Icon name="trash" size={16} /></button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
