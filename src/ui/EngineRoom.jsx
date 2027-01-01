import { Icon } from './Icon.jsx'
import { evalLabel } from './format.js'

// Why there is nothing to show for a move that needed no search
function shortcut(t) {
  if (t.book) return 'Played from its opening book, without searching.'
  if (t.forced) return 'Only one legal move, so there was nothing to search.'
  if (t.nodes) return 'Out of time, so it moved after a glance.'
  return 'Picked a move at random. This level does that now and then.'
}

function body(thought, thinking) {
  if (!thought) return <p>{thinking ? 'Starting to search…' : 'The computer’s next search will show here.'}</p>
  if (!thought.line) return <p>{shortcut(thought)}</p>
  return (
    <>
      <dl>
        <div><dt>Depth</dt><dd>{thought.depth}</dd></div>
        <div><dt>Positions</dt><dd>{thought.nodes.toLocaleString('en')}</dd></div>
        <div><dt>Score</dt><dd>{evalLabel(thought.score)}</dd></div>
      </dl>
      <p>{thinking ? 'Expects' : 'Expected'} <b>{thought.line.join(' ')}</b></p>
    </>
  )
}

// What the computer is looking at while it searches. Not a live region: it changes many times a second.
export function EngineRoom({ open, onToggle, thought, thinking, onExplain }) {
  return (
    <section className="kf-engine">
      <button type="button" aria-expanded={open} aria-controls="kf-engine-body" onClick={() => onToggle(!open)}>
        <Icon name="gear" />Engine room<Icon name="next" />
      </button>
      <div id="kf-engine-body" hidden={!open}>{open && <>{body(thought, thinking)}<button type="button" className="link" onClick={onExplain}>How does it score a position?</button></>}</div>
    </section>
  )
}
