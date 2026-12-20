import { Piece } from './pieces.jsx'
import { formatClock } from './format.js'

const TYPE_CHARS = ['', 'p', 'n', 'b', 'r', 'q', 'k']

export function PlayerBar({ name, color, captured, advantage, clockMs, timed, active, thinking, low }) {
  const opponent = color === 'w' ? 'b' : 'w'
  return (
    <div className={`kf-player${active ? ' active' : ''}`}>
      <div className={`kf-avatar ${color}`}><Piece type="k" color={color} /></div>
      <div className="kf-player-info">
        <div className="kf-player-name">
          {name}
          {thinking && <span className="kf-thinking" aria-live="polite">thinking<i>.</i><i>.</i><i>.</i></span>}
        </div>
        <div className="kf-captured" aria-label="Captured pieces">
          {captured.map((t, i) => <Piece key={i} type={TYPE_CHARS[t]} color={opponent} className="mini" />)}
          {advantage > 0 && <span className="kf-adv">+{advantage}</span>}
        </div>
      </div>
      {timed && <div className={`kf-clock${active ? ' running' : ''}${low ? ' low' : ''}`} role="timer" aria-label={`${color === 'w' ? 'White' : 'Black'} clock`}>{formatClock(clockMs)}</div>}
    </div>
  )
}
