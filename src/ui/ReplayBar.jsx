import { useEffect, useRef, useState } from 'react'

// Watch a finished game: step, play it through, or have the engine review it.
export function ReplayBar({ ply, plies, onGoTo, onReview, reviewing }) {
  const [playing, setPlaying] = useState(false)
  const running = playing && ply < plies
  const goRef = useRef(onGoTo) // a parent that re-renders often must not restart the timer
  useEffect(() => { goRef.current = onGoTo })
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => goRef.current(ply + 1), 900)
    return () => clearTimeout(t)
  }, [running, ply])
  const step = to => { setPlaying(false); onGoTo(to) }
  const toggle = () => {
    if (!running && ply >= plies) onGoTo(0)
    setPlaying(!running)
  }
  return (
    <div className="kf-replay" role="group" aria-label="Replay controls">
      <button type="button" aria-label="Replay from the start" disabled={!ply} onClick={() => step(0)}>⏮</button>
      <button type="button" aria-label="Replay back" disabled={!ply} onClick={() => step(ply - 1)}>◀</button>
      <button type="button" className="primary" disabled={!plies} onClick={toggle}>{running ? 'Pause' : 'Watch'}</button>
      <button type="button" aria-label="Replay forward" disabled={ply >= plies} onClick={() => step(ply + 1)}>▶</button>
      <button type="button" aria-label="Replay to the end" disabled={ply >= plies} onClick={() => step(plies)}>⏭</button>
      {onReview && <button type="button" className="gold" disabled={!plies || reviewing} onClick={onReview}>{reviewing ? 'Reviewing…' : 'Engine review'}</button>}
    </div>
  )
}
