import { Icon } from './Icon.jsx'
import { LEVELS, levelById } from '../engine/levels.js'
import { TimeControls } from './TimeControls.jsx'
import { Piece } from './pieces.jsx'

const RANKS = ['p', 'n', 'b', 'r', 'q'] // a stronger piece for each harder level

export function SetupPanel({ setup, onChange, onStart, onEditor, onResume }) {
  return (
    <div className="kf-setup">
      {onResume && <button type="button" className="kf-daily" onClick={onResume}><Icon name="play" />Resume your saved game</button>}
      <div className="kf-seg" role="radiogroup" aria-label="Opponent">
        <button type="button" role="radio" aria-checked={setup.mode === 'computer'} className={setup.mode === 'computer' ? 'on' : ''} onClick={() => onChange({ mode: 'computer' })}><Icon name="cpu" />Play the computer</button>
        <button type="button" role="radio" aria-checked={setup.mode === 'local'} className={setup.mode === 'local' ? 'on' : ''} onClick={() => onChange({ mode: 'local' })}><Icon name="users" />Pass and play</button>
      </div>

      {setup.mode === 'computer' && (
        <>
          <fieldset className="kf-field">
            <legend><Icon name="user" />You play</legend>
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
            <legend><Icon name="chart" />Difficulty</legend>
            <div className="kf-levels" role="radiogroup" aria-label="Difficulty">
              {LEVELS.map(l => (
                <button key={l.id} type="button" role="radio" aria-checked={setup.level === l.id} className={setup.level === l.id ? 'on' : ''} onClick={() => onChange({ level: l.id })}>
                  <Piece type={RANKS[l.id - 1]} color="w" />
                  <span>{l.name}<span className="kf-sr"> {l.blurb}</span></span>
                </button>
              ))}
            </div>
            <p className="kf-note kf-levelnote" aria-hidden="true">{levelById(setup.level).blurb}.</p>
          </fieldset>
        </>
      )}

      <TimeControls value={setup.tcId} onChange={tcId => onChange({ tcId })} />

      <button type="button" className="kf-start" onClick={onStart}><Icon name="play" />Start game</button>
      {onEditor && <button type="button" className="kf-linkbtn" onClick={onEditor}><Icon name="hand" />Set up a position in the board editor</button>}
    </div>
  )
}
