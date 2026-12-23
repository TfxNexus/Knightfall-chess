import { Icon } from './Icon.jsx'
import { LEVELS } from '../engine/levels.js'
import { played, scorePercent, totals } from '../stats.js'

const pct = r => {
  const p = scorePercent(r)
  return p === null ? 'None yet' : `${p}%`
}

// wins, draws and losses as one split bar
const Bar = ({ r }) => (
  <span className="kf-wdl" aria-hidden="true">
    {['w', 'd', 'l'].map(k => <i key={k} className={k} style={{ flexGrow: r[k] }} />)}
  </span>
)

export function StatsPanel({ stats, onReset }) {
  const all = totals(stats)
  const none = played(all) === 0
  return (
    <div className="kf-stats">
      <h3><Icon name="chart" />Your record against the computer</h3>
      {none && <p className="kf-empty">Finish a game against the computer and your record for that level shows up here.</p>}
      <div className="kf-tiles">
        <div><b>{played(all)}</b><span>Games</span></div>
        <div className="win"><b>{all.w}</b><span>Wins</span></div>
        <div><b>{none ? '0%' : pct(all)}</b><span>Win score</span></div>
      </div>
      <Bar r={all} />
      <div className="kf-tablewrap">
        <table>
          <caption className="kf-sr">Wins, losses and draws for each difficulty level</caption>
          <thead>
            <tr><th scope="col">Level</th><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Drawn</th><th scope="col" title="Wins plus half of the draws">Score</th></tr>
          </thead>
          <tbody>
            {LEVELS.map(l => {
              const r = stats[l.id]
              return (
                <tr key={l.id}>
                  <th scope="row">{l.name}<Bar r={r} /></th>
                  <td>{r.w}</td><td>{r.l}</td><td>{r.d}</td><td>{pct(r)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr><th scope="row">All levels</th><td>{all.w}</td><td>{all.l}</td><td>{all.d}</td><td>{pct(all)}</td></tr>
          </tfoot>
        </table>
      </div>
      <p className="kf-note">Score counts a win as 1 and a draw as half. Pass and play and analysis games are not counted.</p>
      <div className="kf-row">
        <button type="button" className="danger" disabled={none} onClick={onReset}><Icon name="trash" />Reset stats</button>
      </div>
    </div>
  )
}
