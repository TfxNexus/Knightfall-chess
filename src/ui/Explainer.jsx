import { useEffect, useRef, useState } from 'react'
import { AiClient } from '../ai.js'
import { Position } from '../engine/position.js'
import { explain } from '../engine/evaluate.js'
import { EXAMPLES } from './explainExamples.js'

const PARTS = [
  ['material', 'Material', 'Pawn 1, knight 3.2, bishop 3.3, rook 5, queen 9'],
  ['placement', 'Placement', 'How good each piece’s square usually is'],
  ['activity', 'Activity', 'How many squares the pieces can reach'],
  ['king', 'King safety', 'Pawns in front of the king, enemy pieces near it'],
  ['pawns', 'Pawns', 'Passed pawns help; doubled and lone ones hurt'],
  ['rooks', 'Rooks', 'Open files and the seventh rank'],
  ['bishops', 'Bishop pair', 'A bonus for owning both bishops'],
  ['chase', 'Chasing the king', 'When far ahead, push a bare king to the edge'],
]
const pawns = cp => `${cp > 0 ? '+' : cp < 0 ? '-' : ''}${(Math.abs(cp) / 100).toFixed(2)}`
const verdict = cp => (Math.abs(cp) < 10 ? 'Level' : `${cp > 0 ? 'White' : 'Black'} is ahead`)
const number = n => n.toLocaleString('en')

// Names the idea that moved the score the most since the previous position
function changeNote(now, was) {
  const diff = now.score - was.score
  const [id, name] = PARTS.reduce((a, b) => (Math.abs(now.parts[b[0]] - was.parts[b[0]]) > Math.abs(now.parts[a[0]] - was.parts[a[0]]) ? b : a))
  return now.parts[id] === was.parts[id] ? 'Your change made no difference.' : `Your change: ${pawns(diff)}, mostly ${name.toLowerCase()}.`
}

function Search({ fen }) {
  const client = useRef(null)
  const [found, setFound] = useState(null) // { fen, busy, ... } for the position it was asked about
  useEffect(() => () => client.current?.terminate(), [])
  const here = found?.fen === fen ? found : null
  const look = () => {
    client.current = client.current || new AiClient()
    setFound({ fen, busy: true })
    const settle = r => setFound(f => (f?.fen === fen ? { fen, ...r } : f))
    client.current.request({ type: 'explore', startFen: fen, moves: [] }).then(settle, () => settle({ error: true }))
  }
  return (
    <section className="kf-explain-search">
      <h3>Then it looks ahead</h3>
      <p>The score above is for the board as it stands. To pick a move, the engine plays moves in its head and scores where they lead. It skips replies that cannot change its mind, which is called pruning.</p>
      <div role="status">
        {here?.error && <p>The search failed. Try again.</p>}
        {here && !here.busy && !here.error && (here.moves === 0 ? <p>The game is over here, so there is nothing to search.</p> : (
          <>
            <dl>
              <div><dt>Legal moves</dt><dd>{here.moves}</dd></div>
              <div><dt>Every line</dt><dd>{here.full >= here.limit ? 'Over ' : ''}{number(here.full)}</dd></div>
              <div><dt>Looked at</dt><dd>{number(here.nodes)}</dd></div>
            </dl>
            <p>Searching {here.depth} {here.depth === 1 ? 'move' : 'moves'} deep, counting each side’s turn, it chose <b>{here.best}</b> with a score of <b>{pawns(here.score)}</b>.</p>
          </>
        ))}
      </div>
      <button type="button" className="kf-daily" disabled={here?.busy} onClick={look}>{here?.busy ? 'Searching…' : 'Search this position'}</button>
    </section>
  )
}

// The evaluation of the board beside it, split into its parts. `result` comes from the editor.
export function Explainer({ result, load }) {
  const [example, setExample] = useState(null)
  const [seen, setSeen] = useState({ fen: null, now: null, was: null })
  if (result.ok && result.fen !== seen.fen) {
    // loading an example starts afresh; anything else is the visitor's own change
    setSeen({ fen: result.fen, now: explain(new Position(result.fen)), was: result.fen === example?.fen ? null : seen.now })
  }
  const choose = e => {
    const next = EXAMPLES.find(x => x.id === e.target.value) || null
    setExample(next)
    if (next) load(next.fen)
  }
  const { now, was } = seen
  const most = now ? Math.max(50, ...Object.values(now.parts).map(Math.abs)) : 50

  return (
    <div className="kf-explain">
      <header>
        <h2>How the engine scores</h2>
        <p className="kf-note">Move any piece on the board and watch the score change. Scores are in pawns: plus is good for White, minus for Black.</p>
      </header>
      <div className="kf-field">
        <label htmlFor="kf-example">Example</label>
        <select id="kf-example" value={example?.id || ''} onChange={choose}>
          <option value="">Choose a position</option>
          {EXAMPLES.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {example && <p><b>Try it:</b> {example.hint}</p>}
      </div>
      {!result.ok ? <p className="kf-error" role="alert">{result.message}</p> : now && (
        <>
          <div className="kf-explain-total" role="status">
            <strong>{pawns(now.score)}</strong>
            <span>{verdict(now.score)}{was && <small>{changeNote(now, was)}</small>}</span>
          </div>
          <table>
            <caption className="kf-sr">What the score is made of</caption>
            <tbody>
              {PARTS.map(([id, name, about]) => {
                const v = now.parts[id]
                return (
                  <tr key={id} className={v ? '' : 'zero'}>
                    <th scope="row">{name}<small>{about}</small></th>
                    <td className="bar" aria-hidden="true"><i className={v < 0 ? 'black' : 'white'} style={{ width: `${(Math.abs(v) / most) * 50}%` }} /></td>
                    <td>{pawns(v)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <Search fen={result.fen} />
        </>
      )}
      <h3>Change the position</h3>
    </div>
  )
}
