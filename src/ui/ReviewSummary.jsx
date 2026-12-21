import { CLASSES, winPercent } from '../engine/review.js'
import { LABEL } from './reviewText.js'
import { reviewNote } from './reviewText.js'

const pct = n => (n === null ? 'n/a' : `${Math.round(n)}%`)

function EvalGraph({ result, shownPly, onGoTo }) {
  const n = result.evals.length - 1
  if (n < 1) return null
  const x = i => (i / n) * 100
  const y = cp => 40 * (1 - winPercent(cp) / 100)
  const line = result.evals.map((e, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(e).toFixed(2)}`).join(' ')
  const jump = e => {
    const box = e.currentTarget.getBoundingClientRect()
    onGoTo(Math.max(0, Math.min(n, Math.round(((e.clientX - box.left) / box.width) * n))))
  }
  return (
    <svg className="kf-graph" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" focusable="false" onClick={jump}>
      <path className="area" d={`${line} L100 40 L0 40 Z`} />
      <path className="line" d={line} />
      <line className="mid" x1="0" y1="20" x2="100" y2="20" />
      {result.moves.filter(m => m.cls === 'mistake' || m.cls === 'blunder').map(m => (
        <line key={m.ply} className={`tick ${m.cls}`} x1={x(m.ply)} y1="34" x2={x(m.ply)} y2="40" />
      ))}
      <line className="now" x1={x(shownPly)} y1="0" x2={x(shownPly)} y2="40" />
    </svg>
  )
}

export function ReviewSummary({ review, shownPly, onGoTo, onCancel }) {
  if (!review) return null
  if (review.status === 'running') {
    return (
      <div className="kf-review" role="region" aria-label="Game review">
        <p id="kf-review-progress">Analysing position {review.done} of {review.total}</p>
        <progress value={review.done} max={review.total} aria-labelledby="kf-review-progress" />
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    )
  }
  if (review.status === 'error') {
    return <div className="kf-review" role="region" aria-label="Game review"><p className="kf-error" role="alert">The review could not be finished.</p></div>
  }
  const r = review.result
  return (
    <div className="kf-review" role="region" aria-label="Game review">
      <p className="kf-accuracy"><span>Accuracy</span> <b>White {pct(r.accuracy.w)}</b> <b>Black {pct(r.accuracy.b)}</b></p>
      <EvalGraph result={r} shownPly={shownPly} onGoTo={onGoTo} />
      <p className="kf-review-note" aria-live="polite">{reviewNote(r, shownPly) || 'Step through the moves to see how each one was judged.'}</p>
      <table className="kf-review-table">
        <caption className="kf-sr">Moves by quality</caption>
        <thead><tr><th scope="col">Move quality</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
        <tbody>
          {CLASSES.map(c => (
            <tr key={c} className={`cls-${c}`}><th scope="row">{LABEL[c]}</th><td>{r.counts.w[c]}</td><td>{r.counts.b[c]}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
