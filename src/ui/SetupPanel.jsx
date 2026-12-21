import { LEVELS } from '../engine/levels.js'
import { TIME_CONTROLS } from '../hooks/useChessApp.js'
import { Piece } from './pieces.jsx'

const GROUPS = ['Bullet', 'Blitz', 'Rapid', 'Untimed']

export function SetupPanel({ setup, onChange, onStart, onEditor }) {
  return (
    <div className="kf-setup">
      <div className="kf-seg" role="radiogroup" aria-label="Opponent">
        <button type="button" role="radio" aria-checked={setup.mode === 'computer'} className={setup.mode === 'computer' ? 'on' : ''} onClick={() => onChange({ mode: 'computer' })}>Play the computer</button>
        <button type="button" role="radio" aria-checked={setup.mode === 'local'} className={setup.mode === 'local' ? 'on' : ''} onClick={() => onChange({ mode: 'local' })}>Pass and play</button>
      </div>

      {setup.mode === 'computer' && (
        <>
          <fieldset className="kf-field">
            <legend>You play</legend>
            <div className="kf-colors" role="radiogroup" aria-label="Your colour">
              {[['w', 'White'], ['random', 'Random'], ['b', 'Black']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={setup.color === id} className={setup.color === id ? 'on' : ''} onClick={() => onChange({ color: id })}>
                  {id === 'random' ? (
                    <span className="kf-dice"><Piece type="k" color="w" /><Piece type="k" color="b" /></span>
                  ) : <Piece type="k" color={id} />}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="kf-field">
            <legend>Difficulty</legend>
            <div className="kf-levels" role="radiogroup" aria-label="Difficulty">
              {LEVELS.map(l => (
                <button key={l.id} type="button" role="radio" aria-checked={setup.level === l.id} className={setup.level === l.id ? 'on' : ''} onClick={() => onChange({ level: l.id })}>
                  <b>{l.name}</b>
                  <small>{l.blurb}</small>
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <fieldset className="kf-field">
        <legend>Time control</legend>
        <div className="kf-tcs" role="radiogroup" aria-label="Time control">
          {GROUPS.map(group => (
            <div key={group} className="kf-tcgroup">
              <span>{group}</span>
              {TIME_CONTROLS.filter(t => t.group === group).map(t => (
                <button key={t.id} type="button" role="radio" aria-checked={setup.tcId === t.id} className={setup.tcId === t.id ? 'on' : ''} onClick={() => onChange({ tcId: t.id })}>{t.label}</button>
              ))}
            </div>
          ))}
        </div>
      </fieldset>

      <button type="button" className="kf-start" onClick={onStart}>Start game</button>
      {onEditor && <button type="button" className="kf-linkbtn" onClick={onEditor}>Set up a position in the board editor</button>}
    </div>
  )
}
