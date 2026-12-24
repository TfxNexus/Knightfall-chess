import { squareName } from '../engine/constants.js'

// Where a square sits on the board, as percentages from the top left.
const place = (sq, orientation) => {
  const name = squareName(sq)
  const file = name.charCodeAt(0) - 97, rank = Number(name[1]) - 1
  const flip = orientation === 'b'
  return { left: `${(flip ? 7 - file : file) * 12.5}%`, top: `${(flip ? rank : 7 - rank) * 12.5}%` }
}

// Decoration over the board: a burst where a piece was taken and a pulse on a mated king.
export function MoveFx({ move, mateSq = -1, orientation, id }) {
  return (
    <div className="kf-fx" aria-hidden="true">
      {move?.captured ? <span key={`c${id}`} className="kf-burst" style={place(move.to, orientation)} /> : null}
      {mateSq >= 0 && <span key={`m${id}`} className="kf-mate" style={place(mateSq, orientation)} />}
    </div>
  )
}
