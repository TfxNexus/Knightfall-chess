import { Icon } from '../ui/Icon.jsx'
import { POOL_NAMES } from './rating.js'
const REASON = { checkmate: 'by checkmate', resign: 'by resignation', timeout: 'on time', agreement: 'by agreement',
  abandoned: 'because a player left', stalemate: 'by stalemate', 'insufficient material': 'by insufficient material', 'threefold repetition': 'by threefold repetition',
  'fifty-move rule': 'by the fifty-move rule', 'timeout vs insufficient material': 'on time, but there was not enough material to win' }

export function ResultModal({ winner, color, reason, change, rematch, canReview, onRematch, onReview, onAnalyse, onClose, aborted }) {
  const kind = aborted || !winner ? 'draw' : winner === color ? 'win' : 'loss'
  const title = aborted ? 'Game aborted' : { win: 'You won', loss: 'You lost', draw: 'Draw' }[kind]
  return (
    <div className="kf-modal-backdrop" onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className={`kf-modal kf-result-modal ${kind}`} role="dialog" aria-modal="true" aria-label="Game result">
        <span className="kf-medal"><Icon name={{ win: 'trophy', loss: 'flag', draw: 'users' }[kind]} size={34} /></span>
        <h2>{title}</h2>
        <p>{aborted ? 'A side never moved, so ratings stay the same.' : REASON[reason] || String(reason || '')}</p>
        {change && <div className="kf-delta"><b>{change.now}{change.provisional ? '?' : ''}</b><span>{change.delta < 0 ? '' : '+'}{change.delta}</span></div>}
        {change?.pool && <small className="kf-note">{POOL_NAMES[change.pool]} rating{change.provisional ? ', still provisional' : ''}</small>}
        <button type="button" autoFocus className="primary" disabled={rematch === color} onClick={onRematch}>
          <Icon name="repeat" />{rematch === color ? 'Waiting for rematch' : rematch ? 'Accept rematch' : 'Rematch'}
        </button>
        <div className="kf-row nowrap">
          <button type="button" disabled={!canReview} onClick={onReview}><Icon name="chart" />Game review</button>
          <button type="button" disabled={!canReview} onClick={onAnalyse}><Icon name="search" />Analysis</button>
        </div>
        <button type="button" className="kf-linkbtn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
