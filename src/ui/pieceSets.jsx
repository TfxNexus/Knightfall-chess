// Original piece artwork, drawn as inline SVG so it stays crisp at any board size.
// Each piece is drawn once on a 45x45 grid and filled per colour.
// Shapes are grouped into sets. Classic is the detailed set, Flat is simpler and bolder.

const CLASSIC = {
  p: (
    <>
      <circle cx="22.5" cy="12.5" r="5.2" />
      <path d="M17.5 20.5h10v2.2h-10z" />
      <path d="M18.6 22.7c0 5-3.6 7.4-4.6 13.3h17c-1-5.9-4.6-8.3-4.6-13.3z" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
  r: (
    <>
      <path d="M12.5 10.5h4.2v3h3.3v-3h5v3h3.3v-3h4.2v7.5h-20z" />
      <path d="M15 18h15l-1.3 17.5h-12.4z" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
  n: (
    <>
      <path d="M12.8 35.5c-.3-9 2.2-14.5 8.2-18.6-1.7-1.1-2.3-2.6-2.1-4.5l-1.7-.6.7-2.6 2.5.2c1.1-2.5 2.7-3.7 4.8-4.2l.4 2.9c6.3 2.8 9.7 9.4 9.7 27.4z" />
      <path d="M14.3 24.4c1.7-.8 3.1-2.2 4-4.2" fill="none" />
      <circle cx="24.3" cy="14.7" r="1.15" className="eye" />
      <path d="M17.8 16.8l-3.2 3.4" fill="none" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
  b: (
    <>
      <circle cx="22.5" cy="7.2" r="2.4" />
      <path d="M22.5 9c4.6 3.9 7 8.1 7 11.7 0 2.7-1.8 4.4-3.3 6.3h-7.4c-1.5-1.9-3.3-3.6-3.3-6.3 0-3.6 2.4-7.8 7-11.7z" />
      <path d="M22.5 13.5l2.6 4.8" fill="none" className="slit" />
      <path d="M17.8 27h9.4l3.5 8.5H14.3z" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
  q: (
    <>
      <circle cx="8.8" cy="13.6" r="2.3" />
      <circle cx="16.2" cy="9.8" r="2.3" />
      <circle cx="22.5" cy="8.2" r="2.3" />
      <circle cx="28.8" cy="9.8" r="2.3" />
      <circle cx="36.2" cy="13.6" r="2.3" />
      <path d="M10.5 17l5.5 11 1.6-14.5 4.9 12.8 4.9-12.8 1.6 14.5 5.5-11-2.4 18.5h-20.2z" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
  k: (
    <>
      <path d="M22.5 3.5v8M18.8 7h7.4" fill="none" className="cross" />
      <path d="M22.5 13c5.8 0 9.8 3.7 9.8 8.2 0 2.7-1.8 4.6-3.5 6.2l3 8.1h-18.6l3-8.1c-1.7-1.6-3.5-3.5-3.5-6.2 0-4.5 4-8.2 9.8-8.2z" />
      <path d="M16.5 27.4h12" fill="none" className="slit" />
      <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />
    </>
  ),
}

const BASE = <rect x="11.5" y="35.5" width="22" height="3.6" rx="1.4" />

const FLAT = {
  p: (
    <>
      <circle cx="22.5" cy="13" r="6" />
      <path d="M16.5 36c0-8 2.2-12 6-14.5 3.8 2.5 6 6.5 6 14.5z" />
      {BASE}
    </>
  ),
  r: (
    <>
      <path d="M12.5 10h5v4h3v-4h4.5v4h3v-4h5v10.5h-20.5z" />
      <path d="M14.5 20.5h16V36h-16z" />
      {BASE}
    </>
  ),
  n: (
    <>
      <path d="M13.5 36c0-10 3-17 9.5-21l-2-6 5.5 2.5c6 2.5 9.5 9 9.5 24.5z" />
      <circle cx="25" cy="15.5" r="1.2" className="eye" />
      <path d="M16 27l6-3" fill="none" />
      {BASE}
    </>
  ),
  b: (
    <>
      <path d="M22.5 5.5c5 5 8 10 8 14 0 3.5-2 5.5-3.5 8h-9c-1.5-2.5-3.5-4.5-3.5-8 0-4 3-9 8-14z" />
      <path d="M19 24h7" fill="none" className="slit" />
      <path d="M17 27.5h11l3.5 8h-18z" />
      {BASE}
    </>
  ),
  q: (
    <>
      <circle cx="9.5" cy="12.5" r="2" />
      <circle cx="19.5" cy="9.5" r="2" />
      <circle cx="25.5" cy="9.5" r="2" />
      <circle cx="35.5" cy="12.5" r="2" />
      <path d="M9.5 14L15 35h15l5.5-21-6.5 9-3.5-12-3 12-3-12-3.5 12z" />
      {BASE}
    </>
  ),
  k: (
    <>
      <path d="M22.5 3.5v7M19 7h7" fill="none" className="cross" />
      <path d="M22.5 12c6 0 10 4 10 9.5 0 3-1.5 5-3 7l2.5 7h-19l2.5-7c-1.5-2-3-4-3-7 0-5.5 4-9.5 10-9.5z" />
      {BASE}
    </>
  ),
}

export const PIECE_SHAPES = { classic: CLASSIC, flat: FLAT }

// An original third set built from plain geometric forms.
const base = <path d="M10 39h25v-4H10z" />
PIECE_SHAPES.geo = {
  p: <><circle cx="22.5" cy="16" r="6" /><path d="M16 35l4-13h5l4 13z" />{base}</>,
  r: <><path d="M12 9h5v4h3V9h5v4h3V9h5v10H12z" /><path d="M15 19h15v16H15z" />{base}</>,
  n: <><path d="M14 35V20l12-13 2 6 7 8-4 5-8-3 6 12z" /><circle cx="24" cy="16" r="1.5" />{base}</>,
  b: <><path d="M22.5 7l9 14-9 9-9-9z" /><path d="M18 35l2-7h5l2 7z" />{base}</>,
  q: <><path d="M9 13l8 9 5.5-14 5.5 14 8-9-5 22H14z" />{base}</>,
  k: <><path d="M20 4h5v4h4v5h-4v4h-5v-4h-4V8h4z" /><path d="M12 19h21l-5 16H17z" />{base}</>,
}
