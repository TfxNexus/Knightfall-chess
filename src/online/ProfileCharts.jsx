import { Icon } from '../ui/Icon.jsx'
import { LEVELS } from '../engine/levels.js'
import { PUZZLES } from '../puzzles/puzzles.js'
import { totals as sumStats, scorePercent } from '../stats.js'

export function Card({ icon, title, wide, children }) {
  return <section className={`kf-card${wide ? ' wide' : ''}`}><h3><Icon name={icon} />{title}</h3>{children}</section>
}

export function Tile({ icon, value, label, tone = '' }) {
  return <div className={`kf-stat ${tone}`}><Icon name={icon} size={22} /><b>{value}</b><span>{label}</span></div>
}

export function Ring({ parts, centre, label }) {
  const sum = parts.reduce((n, p) => n + p[0], 0) || 1
  return (
    <svg className="kf-ringchart" viewBox="0 0 42 42" role="img" aria-label={label}>
      <circle className="track" cx="21" cy="21" r="15.9" />
      {parts.map(([n, tone], i) => {
        const size = (n / sum) * 100
        const offset = 25 - (parts.slice(0, i).reduce((t, p) => t + p[0], 0) / sum) * 100
        return n ? <circle key={tone} className={tone} cx="21" cy="21" r="15.9" strokeDasharray={`${size} ${100 - size}`} strokeDashoffset={offset} /> : null
      })}
      <text x="21" y="23.5">{centre}</text>
    </svg>
  )
}

export function RatingGraph({ history, name = 'Rating', unit = 'rated games', empty = 'Play a rated game to start your rating graph.' }) {
  if (history.length < 2) return <p className="kf-note">{empty}</p>
  const low = Math.min(...history) - 10, high = Math.max(...history) + 10
  const x = i => 4 + (i / (history.length - 1)) * 292
  const y = v => 106 - ((v - low) / (high - low)) * 100
  const line = history.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  return (
    <figure className="kf-rgraph">
      <svg viewBox="0 0 300 112" role="img" aria-label={`${name} from ${history[0]} to ${history.at(-1)} over ${history.length} ${unit}`}>
        <defs><linearGradient id="kf-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#81b64c" stopOpacity=".55" /><stop offset="1" stopColor="#81b64c" stopOpacity="0" /></linearGradient></defs>
        {[6, 56, 106].map(v => <line key={v} x1="4" x2="296" y1={v} y2={v} />)}
        <polygon points={`4,112 ${line} 296,112`} fill="url(#kf-fill)" />
        <polyline points={line} />
        {history.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === history.length - 1 ? 4 : 2}><title>{v}</title></circle>)}
      </svg>
      <figcaption><span>Low {low + 10}</span><span>High {high - 10}</span></figcaption>
    </figure>
  )
}

export function Meter({ label, value, max, note }) {
  return (
    <div className="kf-meter">
      <span>{label}</span><b>{note}</b>
      <i><i style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></i>
    </div>
  )
}

// Games against the computer and puzzles live on this device only, so only you see them.
export function DeviceStats({ local }) {
  if (!local) return null
  const all = sumStats(local.stats)
  const solved = Object.keys(local.puzzles.solved).length
  return (
    <>
      <Card icon="cpu" title="Vs computer (this device)">
        {LEVELS.map(l => {
          const r = local.stats[l.id], n = r.w + r.l + r.d
          return <Meter key={l.id} label={l.name} value={scorePercent(r) || 0} max={100} note={n ? `${r.w}W ${r.d}D ${r.l}L` : 'Not played'} />
        })}
        <p className="kf-note">{all.w + all.l + all.d} games. Bars show your score.</p>
      </Card>
      <Card icon="bulb" title="Puzzles (this device)">
        <Ring parts={[[solved, 'w'], [PUZZLES.length - solved, 'rest']]} centre={solved} label={`${solved} of ${PUZZLES.length} puzzles solved`} />
        <div className="kf-statgrid">
          <Tile icon="flame" value={local.puzzles.streak} label="Streak" />
          <Tile icon="trophy" value={local.puzzles.best} label="Best streak" />
          <Tile icon="check" value={local.puzzles.clean} label="Clean solves" />
        </div>
      </Card>
    </>
  )
}
