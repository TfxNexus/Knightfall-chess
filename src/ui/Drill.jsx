import { useEffect, useRef, useState } from 'react'
import { Board } from './Board.jsx'
import { MoveInput } from './MoveInput.jsx'
import { parseTypedMove } from '../engine/entry.js'
import { moveToUci } from '../engine/san.js'
import { WHITE } from '../engine/constants.js'
import { judge, positionAt } from '../training.js'
import { playSound } from '../sound.js'

// One position to solve. The other side's moves play themselves.
export function Drill({ drill, side, settings, onSolved, onWrong }) {
  const [step, setStep] = useState(0)
  const [note, setNote] = useState('')
  const game = positionAt(drill, step)
  const you = side || (positionAt(drill, 0).turn === WHITE ? 'w' : 'b')
  const done = step >= drill.solution.length
  const mine = !done && (game.turn === WHITE ? 'w' : 'b') === you

  const solved = useRef(onSolved)
  useEffect(() => { solved.current = onSolved })
  useEffect(() => {
    if (mine) return
    const t = setTimeout(() => (done ? solved.current?.() : setStep(s => s + 1)), 500)
    return () => clearTimeout(t)
  }, [mine, done, step])

  const play = move => {
    const result = judge(drill, positionAt(drill, step), step, move)
    if (result === 'wrong') {
      playSound('illegal', settings.sound)
      setNote('Not that one.')
      return onWrong?.()
    }
    playSound('move', settings.sound)
    setNote(result === 'solved' ? 'Solved!' : 'Good move.')
    setStep(result === 'solved' ? drill.solution.length : step + 1)
  }
  const onMove = (from, to) => {
    const found = game.movesFrom(from).filter(m => m.to === to)
    const move = found.find(m => moveToUci(m) === drill.solution[step]) || found.at(-1)
    if (move) play(move)
    return !!move
  }
  const typed = text => {
    const r = parseTypedMove(game.pos, text)
    if (!r.move) return { ok: false, message: r.message }
    play(r.move)
    return { ok: true }
  }

  return (
    <div className="kf-drill">
      <div className="kf-boardline">
        <Board
          board={game.pos.board} orientation={you} turn={game.turn} interactive={mine}
          lastMove={game.history.at(-1)?.move || null} checkSq={-1}
          getTargets={sq => (mine ? game.movesFrom(sq).map(m => ({ to: m.to, capture: m.captured !== 0 })) : [])}
          onMove={onMove} showCoords={settings.coords} hints={settings.hints} animate positionKey={`${drill.id}:${step}`}
        />
      </div>
      <p role="status">{note || `${you === 'w' ? 'White' : 'Black'} to move.`}</p>
      {mine && <MoveInput onSubmit={typed} />}
    </div>
  )
}
