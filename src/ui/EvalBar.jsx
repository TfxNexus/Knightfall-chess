import { MATE } from '../engine/search.js'

export function EvalBar({ score, orientation }) {
  const known = score !== null && score !== undefined
  const isMate = known && Math.abs(score) > MATE - 200
  const pct = !known ? 50 : isMate ? (score > 0 ? 100 : 0) : 100 / (1 + Math.exp(-score / 280))
  let label = ''
  if (known) {
    if (isMate) label = `#${Math.max(1, Math.ceil((MATE - Math.abs(score)) / 2))}`
    else label = `${score > 0 ? '+' : score < 0 ? '-' : ''}${(Math.abs(score) / 100).toFixed(1)}`
  }
  const whiteAhead = known && score >= 0
  const whiteOnBottom = orientation === 'w'
  return (
    <div className="kf-eval" role="img" aria-label={known ? `Evaluation ${label}` : 'Evaluation loading'}>
      <div className="kf-eval-white" style={{ height: `${pct}%`, [whiteOnBottom ? 'bottom' : 'top']: 0 }} />
      <span className={`kf-eval-label ${whiteAhead === whiteOnBottom ? 'bottom' : 'top'} ${whiteAhead ? 'on-white' : 'on-black'}`}>{label}</span>
    </div>
  )
}
