import { useEffect, useRef } from 'react'
import { Icon } from './Icon.jsx'
import { describeResult } from './format.js'
import { MoveInput } from './MoveInput.jsx'
import { ReviewSummary } from './ReviewSummary.jsx'
import { reviewMark, reviewLabel } from './reviewText.js'

const PIECE_GLYPH = { N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔' }

function figurine(san) {
  const first = san[0]
  return PIECE_GLYPH[first] ? PIECE_GLYPH[first] + san.slice(1) : san
}

export function MovePanel({ game, shownPly, phase, mode, canUndo, onGoTo, onFlip, onUndo, onDraw, onResign, onNew, onRematch, onAnalyse, hint, opening, moveInput, review, onReview, onCancelReview, engine }) {
  const listRef = useRef(null)
  const entries = game.history
  const parts = game.startFen.split(' ')
  const startsWithBlack = parts[1] === 'b'
  const startNumber = parseInt(parts[5], 10) || 1
  // each slot is { entry, ply }; a game that starts with Black to move gets an empty first slot
  const slots = entries.map((entry, i) => ({ entry, ply: i + 1 }))
  if (startsWithBlack) slots.unshift(null)
  const rows = []
  for (let i = 0; i < slots.length; i += 2) rows.push([slots[i], slots[i + 1]])

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const el = list.querySelector('[aria-current="true"]')
    if (el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2
    else list.scrollTop = 0
  }, [shownPly, entries.length])

  const cell = slot => slot && (
    <button
      type="button"
      className={`kf-ply${slot.ply === shownPly ? ' current' : ''}`}
      aria-current={slot.ply === shownPly ? 'true' : undefined}
      onClick={() => onGoTo(slot.ply)}
    >
      {figurine(slot.entry.san)}
      {mark(slot.ply) && <span className={`kf-mark ${marked(slot.ply)}`} role="img" aria-label={reviewLabel(marked(slot.ply))}>{mark(slot.ply)}</span>}
    </button>
  )

  const res = game.result ? describeResult(game.result) : null
  const reviewDone = review && review.status === 'done' ? review.result : null
  const marked = ply => (reviewDone ? reviewDone.moves[ply - 1].cls : null)
  const mark = ply => (reviewDone ? reviewMark(reviewDone.moves[ply - 1].cls) : null)
  const canReview = entries.length >= 2 && (phase !== 'playing' || mode === 'analysis') && !review
  const reviewButton = canReview && <button type="button" onClick={onReview}><Icon name="chart" /> Review game</button>

  return (
    <div className="kf-moves">
      {opening && <p className="kf-opening"><b>{opening.eco}</b> {opening.name}</p>}
      <ReviewSummary review={review} shownPly={shownPly} onGoTo={onGoTo} onCancel={onCancelReview} />
      <div className="kf-movelist" ref={listRef} tabIndex={0} aria-label="Move list">
        {rows.length === 0 && <p className="kf-empty">Moves will appear here. Use the arrow keys to step through the game.</p>}
        {rows.map((pair, r) => (
          <div className="kf-moverow" key={r}>
            <span className="kf-movenum">{startNumber + r}</span>
            {cell(pair[0]) || <span className="kf-ply gap">…</span>}
            {cell(pair[1])}
          </div>
        ))}
      </div>

      {res && (
        <div className="kf-result" role="status">
          <strong>{res.title}</strong> <span>{res.detail}</span>
        </div>
      )}

      {engine}

      {phase === 'playing' && moveInput && <MoveInput onSubmit={moveInput.onSubmit} inputRef={moveInput.inputRef} />}

      <div className="kf-nav" role="toolbar" aria-label="Move navigation">
        <button type="button" onClick={() => onGoTo(0)} aria-label="First position" disabled={shownPly === 0}><Icon name="first" /></button>
        <button type="button" onClick={() => onGoTo(shownPly - 1)} aria-label="Previous move" disabled={shownPly === 0}><Icon name="prev" /></button>
        <button type="button" onClick={() => onGoTo(shownPly + 1)} aria-label="Next move" disabled={shownPly >= entries.length}><Icon name="next" /></button>
        <button type="button" onClick={() => onGoTo(entries.length)} aria-label="Latest position" disabled={shownPly >= entries.length}><Icon name="last" /></button>
        <button type="button" onClick={onFlip} aria-label="Flip board" title="Flip board (F)"><Icon name="flip" /></button>
      </div>

      {phase === 'playing' ? (
        <div className="kf-actions">
          <button type="button" onClick={onUndo} disabled={!canUndo}><Icon name="undo" /> {mode === 'analysis' ? 'Undo' : 'Takeback'}</button>
          {hint && hint.enabled && (
            <button type="button" onClick={hint.onClick} disabled={!hint.available} title="Show a hint (H)" aria-label={`Hint, ${hint.left} left`}>
              <Icon name="bulb" /> Hint ({hint.left})
            </button>
          )}
          {mode !== 'analysis' && <button type="button" onClick={onDraw}><span className="half">½</span> Draw</button>}
          {mode !== 'analysis' && <button type="button" className="danger" onClick={onResign}><Icon name="flag" /> Resign</button>}
          {reviewButton}
          {mode === 'analysis' && <button type="button" onClick={onNew}><Icon name="plus" /> New game</button>}
        </div>
      ) : (
        <div className="kf-actions">
          <button type="button" className="primary" onClick={onNew}><Icon name="plus" /> New game</button>
          {mode !== 'analysis' && <button type="button" onClick={onRematch}><Icon name="repeat" />Rematch</button>}
          {mode !== 'analysis' && <button type="button" onClick={onAnalyse}><Icon name="search" />Analyse</button>}
          {reviewButton}
        </div>
      )}
    </div>
  )
}
