import { useMemo } from 'react'
import { Game } from '../engine/game.js'
import { Piece } from './pieces.jsx'

const RANKS = [8, 7, 6, 5, 4, 3, 2, 1]
const FILES = 'abcdefgh'

// The final position of a saved game, as a small picture.
export function MiniBoard({ pgn, flipped }) {
  const squares = useMemo(() => {
    try {
      const [placement] = Game.fromPgn(pgn).fen.split(' ')
      return placement.split('/').join('').replace(/\d/g, n => '.'.repeat(+n)).split('')
    } catch {
      return null // an unreadable save just has no picture
    }
  }, [pgn])
  if (!squares) return null
  const shown = flipped ? [...squares].reverse() : squares
  return (
    <span className="kf-mini" aria-hidden="true">
      {RANKS.flatMap((rank, r) => [...FILES].map((file, f) => {
        const p = shown[r * 8 + f]
        return <i key={file + rank} className={(r + f) % 2 ? 'dk' : ''}>{p !== '.' && <Piece type={p.toLowerCase()} color={p === p.toLowerCase() ? 'b' : 'w'} />}</i>
      }))}
    </span>
  )
}
