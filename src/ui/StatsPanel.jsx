import { Icon } from './Icon.jsx'
import { accuracyTrend } from '../progress.js'
import { Card, Meter, RatingGraph } from '../online/ProfileCharts.jsx'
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

// openings from saved games, most played first
const openings = archive => Object.entries(archive.reduce((m, a) => {
  const name = /\[Opening "([^"]+)"\]/.exec(a.pgn || '')?.[1]
  return name ? { ...m, [name]: (m[name] || 0) + 1 } : m
}, {})).sort((a, b) => b[1] - a[1]).slice(0, 5)

export function StatsPanel({ stats, onReset, archive = [], puzzles }) {
  const top = openings(archive)
  const trend = accuracyTrend(archive)
  const beat = id => stats[id]?.w > 0
  const all = totals(stats)
  const none = played(all) === 0
  const badges = [
    ['First win', 'flag', all.w > 0], ['Ten games', 'clock', played(all) >= 10], ['Giant slayer', 'crown', beat(LEVELS.at(-1).id)],
    ['Full ladder', 'trophy', LEVELS.every(l => beat(l.id))], ['Puzzle streak 10', 'flame', puzzles?.best >= 10], ['50 puzzles', 'bulb', Object.keys(puzzles?.solved || {}).length >= 50],
  ]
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
      <div className="kf-cards">
        <Card icon="trophy" title={`Achievements ${badges.filter(b => b[2]).length}/${badges.length}`} wide>
          <ul className="kf-badges">
            {badges.map(([name, icon, done]) => <li key={name} className={done ? 'done' : ''}><Icon name={done ? icon : 'lock'} size={26} /><b>{name}</b><small>{done ? 'Unlocked' : 'Locked'}</small></li>)}
          </ul>
        </Card>
        <Card icon="chart" title="Accuracy trend" wide>
          <RatingGraph history={trend} name="Accuracy" unit="reviewed games" empty="Review two or more of your saved games to see your accuracy trend." />
        </Card>
        <Card icon="search" title="Favourite openings" wide>
          {top.length ? top.map(([name, n]) => <Meter key={name} label={name} value={n} max={top[0][1]} note={n} />) : <p className="kf-note">Finish a few games to see your openings.</p>}
        </Card>
      </div>
    </div>
  )
}
