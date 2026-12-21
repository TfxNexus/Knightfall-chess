import { useContext } from 'react'
import { PIECE_SHAPES } from './pieceSets.jsx'
import { PieceSetContext } from './pieceSet.js'

// Colours live in chess.css (keyed by data-c) so the outline style can restyle them.
export function Piece({ type, color, className = '', set }) {
  const fromContext = useContext(PieceSetContext)
  const shapes = PIECE_SHAPES[set || fromContext] || PIECE_SHAPES.classic
  return (
    <svg
      viewBox="0 0 45 45"
      className={`kf-piece ${className}`}
      data-c={color}
      aria-hidden="true"
      focusable="false"
    >
      <g className="shape" strokeLinejoin="round" strokeLinecap="round">{shapes[type]}</g>
    </svg>
  )
}
