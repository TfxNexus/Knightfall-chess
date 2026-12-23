const REASON = { checkmate: 'by checkmate', resign: 'by resignation', timeout: 'on time', agreement: 'by agreement' }

export function ResultModal({ winner, color, reason, change, rematch, canReview, onRematch, onReview, onAnalyse, onClose, aborted }) {
  const kind = aborted || !winner ? 'draw' : winner === color ? 'win' : 'loss'
  const title = aborted ? 'Game aborted' : { win: 'You won', loss: 'You lost', draw: 'Draw' }[kind]
  return (
    <div className="kf-modal-backdrop" onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className={`kf-modal kf-result-modal ${kind}`} role="dialog" aria-modal="true" aria-label="Game result">
        <h2>{title}</h2>
        <p>{aborted ? 'A side never moved, so ratings stay the same.' : REASON[reason] || String(reason || '')}</p>
        {change && <div className="kf-delta"><b>{change.now}</b><span>{change.delta < 0 ? '' : '+'}{change.delta}</span></div>}
        <button type="button" autoFocus className="primary" disabled={rematch === color} onClick={onRematch}>
          {rematch === color ? 'Waiting for rematch' : rematch ? 'Accept rematch' : 'Rematch'}
        </button>
        <div className="kf-row nowrap">
          <button type="button" disabled={!canReview} onClick={onReview}>Game review</button>
          <button type="button" disabled={!canReview} onClick={onAnalyse}>Analysis</button>
        </div>
        <button type="button" className="kf-linkbtn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
