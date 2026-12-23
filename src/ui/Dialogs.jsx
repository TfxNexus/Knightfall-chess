import { Icon } from './Icon.jsx'
import { describeResult } from './format.js'

export function ConfirmDialog({ title, body, confirmLabel, onConfirm, onCancel, danger }) {
  return (
    <div className="kf-modal-backdrop" onClick={onCancel}>
      <div className="kf-modal" role="alertdialog" aria-modal="true" aria-labelledby="kf-confirm-title" onClick={e => e.stopPropagation()}>
        <h2 id="kf-confirm-title">{title}</h2>
        <p>{body}</p>
        <div className="kf-row end">
          <button type="button" onClick={onCancel} autoFocus>Cancel</button>
          <button type="button" className={danger ? 'danger solid' : 'primary'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}

export function GameOver({ result, onNew, onRematch, onAnalyse, onClose, showRematch, onReview, you }) {
  const r = describeResult(result)
  return (
    <div className="kf-over" role="dialog" aria-label="Game over">
      <button type="button" className="kf-over-close" onClick={onClose} aria-label="Close">×</button>
      <h2>{you && result.winner ? (result.winner === you ? 'You won' : 'You lost') : r.title}</h2>
      <p>{r.detail}</p>
      <div className="kf-row center">
        {showRematch && <button type="button" className="primary" onClick={onRematch}><Icon name="repeat" />Rematch</button>}
        {showRematch && <button type="button" onClick={onReview}><Icon name="chart" />Game review</button>}
        <button type="button" onClick={onAnalyse}><Icon name="search" />Analyse</button>
        <button type="button" onClick={onNew}><Icon name="plus" />New game</button>
      </div>
    </div>
  )
}
