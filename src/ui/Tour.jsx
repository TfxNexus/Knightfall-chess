import { useState } from 'react'
import { load, save } from '../storage.js'

const STEPS = [
  ['Play', 'Take on the computer, a friend beside you or a player online.'],
  ['Puzzles and Train', 'Solve tactics, race the clock in Puzzle Rush and drill openings.'],
  ['Games', 'Watch any finished game again or have the engine review it.'],
  ['Stats and Settings', 'Track your progress and pick your board, pieces and theme.'],
]

// Shown once on a first visit. Skipping counts as seen.
export function Tour() {
  const [step, setStep] = useState(() => (load('tour', false) || window.location.hash.includes('=') ? null : 0))
  if (step === null) return null
  const close = () => { save('tour', true); setStep(null) }
  const [title, text] = STEPS[step]
  return (
    <div className="kf kf-tour">
      <div className="kf-modal-backdrop" onKeyDown={e => e.key === 'Escape' && close()}>
        <div className="kf-modal" role="dialog" aria-modal="true" aria-label="Welcome tour">
          <small>{step + 1} of {STEPS.length}</small>
          <h2>{title}</h2>
          <p>{text}</p>
          <div className="kf-row end">
            <button type="button" onClick={close}>Skip</button>
            <button type="button" className="primary" autoFocus onClick={() => (step + 1 < STEPS.length ? setStep(step + 1) : close())}>{step + 1 < STEPS.length ? 'Next' : 'Done'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
