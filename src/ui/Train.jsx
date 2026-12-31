import { useEffect, useMemo, useState } from 'react'
import { Drill } from './Drill.jsx'
import { Icon } from './Icon.jsx'
import { PUZZLES } from '../puzzles/puzzles.js'
import { RUSH_SECONDS, mistakeDrills, openingDrills } from '../training.js'
import { load, save } from '../storage.js'

const MODES = [['rush', 'Puzzle Rush', 'bolt'], ['mistakes', 'My mistakes', 'search'], ['openings', 'Openings', 'grid']]

function Rush({ settings }) {
  const [run, setRun] = useState(null) // { order, at, score, end }
  const [now, setNow] = useState(0)
  const [best, setBest] = useState(() => Math.max(0, Number(load('rush', 0)) || 0))
  const left = run ? Math.max(0, Math.ceil((run.end - now) / 1000)) : RUSH_SECONDS
  useEffect(() => {
    if (!run) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [run])
  const start = () => {
    const at = Date.now()
    setNow(at)
    setRun({ order: [...PUZZLES].sort(() => Math.random() - 0.5), at: 0, score: 0, end: at + RUSH_SECONDS * 1000 })
  }
  const next = point => {
    const score = run.score + point
    if (score > best) { setBest(score); save('rush', score) }
    setRun({ ...run, at: (run.at + 1) % run.order.length, score })
  }
  return (
    <>
      <p className="kf-scoreline"><span>solved <b>{run?.score ?? 0}</b></span><span>time left <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b></span><span>best <b>{best}</b></span></p>
      {run && left > 0
        ? <Drill key={run.order[run.at].id} drill={run.order[run.at]} settings={settings} onSolved={() => next(1)} onWrong={() => next(0)} />
        : <><p>Solve as many puzzles as you can in 3 minutes. A wrong move skips to the next one.</p><button type="button" className="kf-cta" onClick={start}>{run ? 'Play again' : 'Start Rush'}</button></>}
    </>
  )
}

function Lines({ drills, settings, sides, empty }) {
  const [at, setAt] = useState(0)
  const [side, setSide] = useState('w')
  const [tries, setTries] = useState(0)
  if (!drills.length) return <p className="kf-note">{empty}</p>
  const drill = drills[at % drills.length]
  return (
    <>
      <div className="kf-row">
        <select aria-label="Choose a position" value={at % drills.length} onChange={e => setAt(Number(e.target.value))}>
          {drills.map((d, i) => <option key={d.id} value={i}>{i + 1}. {d.name}</option>)}
        </select>
        {sides && <button type="button" onClick={() => setSide(side === 'w' ? 'b' : 'w')}>Play as {side === 'w' ? 'Black' : 'White'}</button>}
        <button type="button" onClick={() => setTries(tries + 1)}><Icon name="undo" />Restart</button>
        <button type="button" onClick={() => setAt((at + 1) % drills.length)}>Next</button>
      </div>
      <Drill key={`${drill.id}:${side}:${tries}`} drill={drill} side={sides ? side : undefined} settings={settings} />
    </>
  )
}

export function Train({ archive, settings }) {
  const [mode, setMode] = useState('rush')
  const openings = useMemo(() => openingDrills(), [])
  const mistakes = useMemo(() => mistakeDrills(archive), [archive])
  return (
    <section className="kf-train">
      <div className="kf-seg" role="radiogroup" aria-label="Training mode">
        {MODES.map(([id, label, icon]) => <button key={id} type="button" role="radio" aria-checked={mode === id} className={mode === id ? 'on' : ''} onClick={() => setMode(id)}><Icon name={icon} />{label}</button>)}
      </div>
      {mode === 'rush' && <Rush settings={settings} />}
      {mode === 'mistakes' && <Lines key="m" drills={mistakes} settings={settings} empty="Run an engine review on a saved game. Your mistakes and blunders appear here." />}
      {mode === 'openings' && <Lines key="o" drills={openings} settings={settings} sides />}
    </section>
  )
}
