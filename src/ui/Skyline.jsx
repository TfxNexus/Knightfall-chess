import { PIECE_SHAPES } from './pieceSets.jsx'

// The home picture: our own pieces as a town at nightfall, with your knight at the front.
// [piece, x, y, scale]; the feet of every piece sit below the bottom edge.
const FAR = [['b', 1, 73, 2.8], ['k', 55, 51, 3.4], ['b', 142, 69, 2.9], ['r', 232, 83, 2.5], ['p', 343, 101, 2]]
const NEAR = [['r', -22, 92, 2.3], ['p', 58, 110, 1.8], ['q', 116, 88, 2.4], ['r', 196, 106, 1.9]]
const LAMPS = [[24, 142], [31, 142], [24, 154], [237, 151], [244, 159], [168, 158], [284, 134], [291, 143]]

const Town = ({ pieces, className }) => (
  <g className={className} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
    {pieces.map(([type, x, y, scale]) => <g key={x} className="shape" transform={`translate(${x} ${y}) scale(${scale})`}>{PIECE_SHAPES.classic[type]}</g>)}
  </g>
)

export function Skyline({ children }) {
  return (
    <div className="kf-skyline">
      <svg viewBox="0 0 400 172" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="kf-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sky-top)" />
            <stop offset=".55" stopColor="var(--sky-mid)" />
            <stop offset=".95" stopColor="var(--sky-low)" />
          </linearGradient>
        </defs>
        <rect width="400" height="172" fill="url(#kf-sky)" />
        <Town pieces={FAR} className="far" />
        <Town pieces={NEAR} className="near" />
        {LAMPS.map(([x, y]) => <rect key={`${x},${y}`} className="lamp" x={x} y={y} width="3" height="5" />)}
        <Town pieces={[['n', 268, 44, 3.1]]} className="hero" />
      </svg>
      {children}
    </div>
  )
}
