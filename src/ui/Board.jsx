import { useRef, useState } from 'react'
import { Piece } from './pieces.jsx'
import { PIECE_NAMES } from './pieceNames.js'
import { FILES, KNIGHT, BISHOP, ROOK, QUEEN } from '../engine/constants.js'

const TYPE_CHARS = ['', 'p', 'n', 'b', 'r', 'q', 'k']
const PROMO_ORDER = [[QUEEN, 'q'], [KNIGHT, 'n'], [ROOK, 'r'], [BISHOP, 'b']]
const EMPTY_MARKS = { key: '', hl: [], arrows: [] }

function toDisplay(sq, orientation) {
  const file = sq & 7, rank = sq >> 4
  return orientation === 'w' ? { col: file, row: 7 - rank } : { col: 7 - file, row: rank }
}

function fromDisplay(col, row, orientation) {
  const file = orientation === 'w' ? col : 7 - col
  const rank = orientation === 'w' ? 7 - row : row
  return rank * 16 + file
}

function Arrow({ from, to, orientation, className = 'kf-arrow' }) {
  const a = toDisplay(from, orientation), b = toDisplay(to, orientation)
  const x1 = a.col + 0.5, y1 = a.row + 0.5, x2 = b.col + 0.5, y2 = b.row + 0.5
  const dx = x2 - x1, dy = y2 - y1
  const len = Math.hypot(dx, dy)
  const ux = dx / len, uy = dy / len
  const head = 0.42, half = 0.3
  const bx = x2 - ux * head, by = y2 - uy * head
  const sx = x1 + ux * 0.25, sy = y1 + uy * 0.25
  return (
    <g className={className}>
      <line x1={sx} y1={sy} x2={bx} y2={by} strokeWidth="0.17" strokeLinecap="round" />
      <polygon points={`${x2 - ux * 0.05},${y2 - uy * 0.05} ${bx - uy * half},${by + ux * half} ${bx + uy * half},${by - ux * half}`} />
    </g>
  )
}

export function Board({
  board, orientation, lastMove, checkSq, turn, interactive, getTargets, onMove,
  showCoords, hints, hint, premove, animate, positionKey, promotion, onPromote, onCancelPromotion, children,
}) {
  const boardRef = useRef(null)
  const [sel, setSel] = useState({ key: '', sq: -1 })
  const [drag, setDrag] = useState(null)
  const [marks, setMarks] = useState(EMPTY_MARKS)
  const gesture = useRef({ wasSelected: false, rightFrom: -1 })

  const selected = sel.key === positionKey ? sel.sq : -1
  const activeMarks = marks.key === positionKey ? marks : EMPTY_MARKS
  const targets = interactive && selected >= 0 ? getTargets(selected) : []
  const targetMap = new Map(targets.map(t => [t.to, t]))

  const squareAt = e => {
    const rect = boardRef.current.getBoundingClientRect()
    const col = Math.min(7, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 8)))
    const row = Math.min(7, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * 8)))
    return fromDisplay(col, row, orientation)
  }

  const localPoint = e => {
    const rect = boardRef.current.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, size: rect.width / 8 }
  }

  const ownPiece = sq => interactive && board[sq] * turn > 0

  const onPointerDown = e => {
    if (promotion) return
    const sq = squareAt(e)
    if (e.button === 2) {
      gesture.current.rightFrom = sq
      boardRef.current.setPointerCapture(e.pointerId)
      return
    }
    if (e.button !== 0) return
    setMarks(EMPTY_MARKS)
    if (selected >= 0 && targetMap.has(sq)) {
      onMove(selected, sq, { drag: false })
      setSel({ key: '', sq: -1 })
      return
    }
    if (ownPiece(sq)) {
      gesture.current = { ...gesture.current, wasSelected: selected === sq }
      setSel({ key: positionKey, sq })
      setDrag({ sq, ...localPoint(e), startX: e.clientX, startY: e.clientY, moved: false })
      boardRef.current.setPointerCapture(e.pointerId)
    } else {
      setSel({ key: '', sq: -1 })
    }
  }

  const onPointerMove = e => {
    if (!drag) return
    const far = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4
    setDrag(d => (d ? { ...d, ...localPoint(e), moved: d.moved || far } : d))
  }

  const onPointerUp = e => {
    if (e.button === 2 && gesture.current.rightFrom >= 0) {
      const from = gesture.current.rightFrom
      const to = squareAt(e)
      gesture.current.rightFrom = -1
      setMarks(prev => {
        const base = prev.key === positionKey ? prev : { key: positionKey, hl: [], arrows: [] }
        if (from === to) {
          const hl = base.hl.includes(to) ? base.hl.filter(s => s !== to) : [...base.hl, to]
          return { ...base, hl }
        }
        const exists = base.arrows.some(a => a[0] === from && a[1] === to)
        const arrows = exists ? base.arrows.filter(a => !(a[0] === from && a[1] === to)) : [...base.arrows, [from, to]]
        return { ...base, arrows }
      })
      return
    }
    if (!drag) return
    const from = drag.sq
    const to = squareAt(e)
    setDrag(null)
    if (drag.moved) {
      if (to !== from && getTargets(from).some(t => t.to === to)) {
        onMove(from, to, { drag: true })
        setSel({ key: '', sq: -1 })
      } else if (to !== from) {
        setSel({ key: '', sq: -1 })
      }
    } else if (gesture.current.wasSelected) {
      setSel({ key: '', sq: -1 })
    }
  }

  const squares = []
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const sq = fromDisplay(col, row, orientation)
      const dark = ((sq & 7) + (sq >> 4)) % 2 === 0
      const target = targetMap.get(sq)
      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq)
      const cls = ['kf-sq', dark ? 'dark' : 'light']
      if (isLast) cls.push('last')
      if (sq === selected) cls.push('selected')
      if (premove && (premove.from === sq || premove.to === sq)) cls.push('premove')
      if (activeMarks.hl.includes(sq)) cls.push('marked')
      squares.push(
        <div key={sq} className={cls.join(' ')} data-square={FILES[sq & 7] + ((sq >> 4) + 1)}>
          {sq === checkSq && <span className="kf-check" />}
          {hints && target && <span className={target.capture ? 'kf-ring' : 'kf-dot'} />}
          {showCoords && col === 0 && <span className="kf-coord rank">{(sq >> 4) + 1}</span>}
          {showCoords && row === 7 && <span className="kf-coord file">{FILES[sq & 7]}</span>}
        </div>,
      )
    }
  }

  const pieces = []
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue }
    const p = board[sq]
    if (!p) continue
    const { col, row } = toDisplay(sq, orientation)
    const type = TYPE_CHARS[Math.abs(p)]
    const color = p > 0 ? 'w' : 'b'
    const slide = animate && lastMove && lastMove.to === sq
    let style
    let key = sq
    if (slide) {
      const from = toDisplay(lastMove.from, orientation)
      style = { '--dx': from.col - col, '--dy': from.row - row }
      key = `${sq}-${lastMove.from}-${p}`
    }
    pieces.push(
      <div
        key={key}
        className={`kf-pc${drag && drag.sq === sq ? ' lifted' : ''}`}
        style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}
        data-piece={`${color}${type}`}
        role="img"
        aria-label={`${color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[type]} on ${FILES[sq & 7]}${(sq >> 4) + 1}`}
      >
        <div className={slide ? 'kf-slide' : undefined} style={style}>
          <Piece type={type} color={color} />
        </div>
      </div>,
    )
  }

  let dragPiece = null
  if (drag && drag.moved) {
    const p = board[drag.sq]
    dragPiece = (
      <div className="kf-drag" style={{ width: drag.size * 1.15, height: drag.size * 1.15, left: drag.x - drag.size * 0.575, top: drag.y - drag.size * 0.575 }}>
        <Piece type={TYPE_CHARS[Math.abs(p)]} color={p > 0 ? 'w' : 'b'} />
      </div>
    )
  }

  let promoPicker = null
  if (promotion) {
    const { col, row } = toDisplay(promotion.to, orientation)
    const fromTop = row === 0
    promoPicker = (
      <div className="kf-promo-backdrop" onPointerDown={onCancelPromotion}>
        <div
          className={`kf-promo ${fromTop ? 'top' : 'bottom'}`}
          style={{ left: `${col * 12.5}%` }}
          onPointerDown={e => e.stopPropagation()}
          role="dialog"
          aria-label="Choose a promotion piece"
        >
          {(fromTop ? PROMO_ORDER : [...PROMO_ORDER].reverse()).map(([type, ch]) => (
            <button key={ch} type="button" onClick={() => onPromote(type)} aria-label={`Promote to ${PIECE_NAMES[ch]}`}>
              <Piece type={ch} color={promotion.color} />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="kf-board-frame">
      <div
        ref={boardRef}
        className={`kf-board${interactive ? ' interactive' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { setDrag(null) }}
        onContextMenu={e => e.preventDefault()}
        role="group"
        aria-label="Chess board"
      >
        <div className="kf-squares">{squares}</div>
        <svg className="kf-marks" viewBox="0 0 8 8" aria-hidden="true">
          {premove && <Arrow from={premove.from} to={premove.to} orientation={orientation} className="kf-arrow kf-premove-arrow" />}
          {hint && <Arrow from={hint.from} to={hint.to} orientation={orientation} className="kf-arrow kf-hint-arrow" />}
          {activeMarks.arrows.map(([f, t]) => <Arrow key={`${f}-${t}`} from={f} to={t} orientation={orientation} />)}
        </svg>
        <div className="kf-pieces">{pieces}</div>
        {dragPiece}
        {promoPicker}
        {children}
      </div>
    </div>
  )
}
