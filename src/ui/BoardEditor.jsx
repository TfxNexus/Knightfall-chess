import { useEffect, useMemo, useRef, useState } from 'react'
import { Piece } from './pieces.jsx'
import { Icon } from './Icon.jsx'
import { PIECE_NAMES } from './pieceNames.js'
import { START_FEN } from '../engine/constants.js'
import {
  START_PLACEMENT, allowedCastling, emptySquares, fenFromEditor, normalizeCastling, squaresFromFen, validateSetup,
} from '../engine/editor.js'

const WHITE_PIECES = [...'KQRBNP']
const BLACK_PIECES = [...'kqrbnp']
const FILES = 'abcdefgh'
const CASTLES = [['K', 'White, short castle (O-O)'], ['Q', 'White, long castle (O-O-O)'], ['k', 'Black, short castle (O-O)'], ['q', 'Black, long castle (O-O-O)']]

const nameOf = letter => `${letter === letter.toUpperCase() ? 'White' : 'Black'} ${PIECE_NAMES[letter.toLowerCase()]}`
const squareName = i => FILES[i & 7] + (8 - (i >> 3))
const pieceOf = letter => <Piece type={letter.toLowerCase()} color={letter === letter.toUpperCase() ? 'w' : 'b'} />

// `panel(result, load)` replaces the heading, for a page that shows something about the position.
export function BoardEditor({ initialFen, panel, canStart, onAnalyse, onPlay, onClose, notify }) {
  const init = useMemo(() => {
    try { return squaresFromFen(initialFen || START_FEN) } catch { return squaresFromFen(START_FEN) }
  }, [initialFen])
  const [squares, setSquares] = useState(init.squares)
  const [turn, setTurn] = useState(init.turn)
  const [castling, setCastling] = useState(init.castling)
  const [tool, setTool] = useState('hand') // 'hand', 'erase' or a piece letter
  const [picked, setPicked] = useState(-1)
  const [flipped, setFlipped] = useState(false)
  const [focusIdx, setFocusIdx] = useState(60)
  const [ghost, setGhost] = useState(null) // { letter, x, y } while a piece is being dragged
  const [fenText, setFenText] = useState('')
  const [fenError, setFenError] = useState('')
  const boardRef = useRef(null)
  const drag = useRef(null) // { letter, from, startX, startY, moved }
  const suppressClick = useRef(false)

  const effective = normalizeCastling(squares, castling)
  const allowed = allowedCastling(squares)
  const result = validateSetup({ squares, turn, castling })
  const fen = fenFromEditor({ squares, turn, castling })

  const indexAt = (x, y) => {
    const r = boardRef.current.getBoundingClientRect()
    if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return -1
    const col = Math.floor(((x - r.left) / r.width) * 8)
    const row = Math.floor(((y - r.top) / r.height) * 8)
    return flipped ? (7 - row) * 8 + (7 - col) : row * 8 + col
  }

  const setSquare = (i, letter) => setSquares(s => s.map((p, k) => (k === i ? letter : p)))

  // ---- dragging, from the palette or from the board ----
  const startDrag = (e, letter, from) => {
    if (e.button !== undefined && e.button !== 0) return
    drag.current = { letter, from, startX: e.clientX, startY: e.clientY, moved: false }
    setGhost(null)
  }

  useEffect(() => {
    const move = e => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return
      d.moved = true
      setGhost({ letter: d.letter, from: d.from, x: e.clientX, y: e.clientY })
    }
    const up = e => {
      const d = drag.current
      drag.current = null
      if (!d || !d.moved) { setGhost(null); return }
      suppressClick.current = true
      setTimeout(() => { suppressClick.current = false }, 0)
      const i = indexAt(e.clientX, e.clientY)
      if (d.from !== null) {
        setSquares(s => s.map((p, k) => (k === d.from ? null : k === i ? d.letter : p)))
        if (i === -1) notify && notify(`Removed the ${nameOf(d.letter).toLowerCase()}`)
        setPicked(-1)
      } else if (i !== -1) {
        setSquare(i, d.letter)
      }
      setGhost(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
  })

  // ---- clicking and keyboard ----
  const clickSquare = i => {
    if (suppressClick.current) return
    setFocusIdx(i)
    if (tool === 'erase') { setSquare(i, null); return }
    if (tool !== 'hand') { setSquare(i, squares[i] === tool ? null : tool); return }
    if (picked === -1) { if (squares[i]) setPicked(i); return }
    if (picked !== i) setSquares(s => s.map((p, k) => (k === picked ? null : k === i ? s[picked] : p)))
    setPicked(-1)
  }

  const onKeyDown = e => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!delta) return
    e.preventDefault()
    const sign = flipped ? -1 : 1
    const col = (focusIdx & 7) + delta[0] * sign
    const row = (focusIdx >> 3) + delta[1] * sign
    if (col < 0 || col > 7 || row < 0 || row > 7) return
    const next = row * 8 + col
    setFocusIdx(next)
    const el = boardRef.current.querySelector(`[data-idx="${next}"]`)
    if (el) el.focus()
  }

  // ---- whole position actions ----
  const load = (fenString, { warn = true } = {}) => {
    try {
      const s = squaresFromFen(fenString)
      setSquares(s.squares); setTurn(s.turn); setCastling(s.castling); setPicked(-1); setFenError('')
      return true
    } catch (e) {
      if (warn) setFenError(e.message)
      return false
    }
  }
  const clear = () => { setSquares(emptySquares()); setCastling(''); setPicked(-1) }
  const reset = () => { load(`${START_PLACEMENT} w KQkq - 0 1`) }
  const copy = async () => {
    try { await navigator.clipboard.writeText(fen); notify && notify('FEN copied') } catch { notify && notify('Copy was blocked by the browser') }
  }
  const applyFen = e => {
    e.preventDefault()
    if (load(fenText)) setFenText('')
  }

  const order = Array.from({ length: 64 }, (_, k) => (flipped ? 63 - k : k))
  const toolButton = (id, label, content) => (
    <button
      key={id} type="button" aria-pressed={tool === id} aria-label={label} title={label}
      className={`kf-tool${tool === id ? ' on' : ''}`}
      onClick={() => { setTool(id); setPicked(-1) }}
      onPointerDown={id.length === 1 ? e => startDrag(e, id, null) : undefined}
    >{content}</button>
  )

  return (
    <>
      <section className="kf-stage" aria-label="Board editor">
        <div className="kf-boardline">
          <div className="kf-board-frame">
            <div className="kf-board kf-edit-board" ref={boardRef} role="group" aria-label="Board editor, 64 squares" onKeyDown={onKeyDown}>
              {order.map((i, k) => {
                const dark = ((i & 7) + (i >> 3)) % 2 === 1
                const letter = squares[i]
                const lifted = ghost && ghost.from === i
                return (
                  <button
                    key={i} type="button" data-idx={i} data-square={squareName(i)}
                    className={`kf-esq ${dark ? 'dark' : 'light'}${picked === i ? ' picked' : ''}`}
                    tabIndex={i === focusIdx ? 0 : -1}
                    aria-label={`${squareName(i)}, ${letter ? nameOf(letter) : 'empty'}`}
                    aria-pressed={picked === i}
                    onClick={() => clickSquare(i)}
                    onFocus={() => setFocusIdx(i)}
                    onPointerDown={letter && tool === 'hand' ? e => startDrag(e, letter, i) : undefined}
                  >
                    {k % 8 === 0 && <span className="kf-coord rank" aria-hidden="true">{8 - (i >> 3)}</span>}
                    {k >= 56 && <span className="kf-coord file" aria-hidden="true">{FILES[i & 7]}</span>}
                    {letter && !lifted && pieceOf(letter)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <aside className="kf-panel kf-editor">
        <div className="kf-editor-body">
          {panel ? panel(result, load) : <h3><Icon name="hand" />Board editor</h3>}
          <p className="kf-note">Drag a piece from the tray onto the board, drag pieces around, or pick a piece and click squares. Drop a piece off the board to remove it. Arrow keys move between squares.</p>

          <div className="kf-tray" role="group" aria-label="Pieces">
            <div className="kf-trayrow">{WHITE_PIECES.map(p => toolButton(p, nameOf(p), pieceOf(p)))}</div>
            <div className="kf-trayrow">
              {BLACK_PIECES.map(p => toolButton(p, nameOf(p), pieceOf(p)))}
            </div>
            <div className="kf-trayrow">
              {toolButton('hand', 'Move pieces', <Icon name="hand" />)}
              {toolButton('erase', 'Erase pieces', <Icon name="x" />)}
            </div>
          </div>

          <fieldset className="kf-fieldset">
            <legend>Side to move</legend>
            <label><input type="radio" name="kf-turn" checked={turn === 'w'} onChange={() => setTurn('w')} /> White</label>
            <label><input type="radio" name="kf-turn" checked={turn === 'b'} onChange={() => setTurn('b')} /> Black</label>
          </fieldset>

          <fieldset className="kf-fieldset">
            <legend>Castling</legend>
            {CASTLES.map(([c, label]) => (
              <label key={c}>
                <input
                  type="checkbox" checked={effective.includes(c)} disabled={!allowed[c]}
                  onChange={e => setCastling(w => (e.target.checked ? w + c : w.replace(c, '')))}
                  aria-label={label}
                /> {label}
              </label>
            ))}
          </fieldset>

          <div className="kf-row">
            <button type="button" onClick={reset}><Icon name="repeat" />Start position</button>
            <button type="button" onClick={clear}><Icon name="trash" />Clear board</button>
            <button type="button" onClick={() => setFlipped(f => !f)}><Icon name="flip" /> Flip</button>
          </div>

          <form className="kf-fenform" onSubmit={applyFen}>
            <label htmlFor="kf-editor-fen">FEN</label>
            <input id="kf-editor-fen" type="text" value={fenText} placeholder={fen} onChange={e => { setFenText(e.target.value); setFenError('') }} spellCheck="false" autoComplete="off" />
            <div className="kf-row nowrap">
              <button type="submit" disabled={!fenText.trim()}><Icon name="check" />Apply FEN</button>
              <button type="button" onClick={copy}><Icon name="copy" />Copy FEN</button>
            </div>
            {fenError && <p className="kf-error" role="alert">{fenError}</p>}
          </form>

          {!result.ok && !panel && <p className="kf-error" role="alert">{result.message}</p>}
          {result.ok && !canStart && <p className="kf-note" role="status">Finish or resign your current game first to play or analyse this position.</p>}

          <div className="kf-row">
            <button type="button" className="primary" disabled={!result.ok || !canStart} onClick={() => onPlay(result.fen)}><Icon name="play" />Play the computer from here</button>
            <button type="button" disabled={!result.ok || !canStart} onClick={() => onAnalyse(result.fen)}><Icon name="search" />Analyse</button>
            <button type="button" onClick={onClose}>Back</button>
          </div>
        </div>
      </aside>

      {ghost && (
        <div className="kf-ghost" style={{ left: ghost.x - 28, top: ghost.y - 28 }} aria-hidden="true">{pieceOf(ghost.letter)}</div>
      )}
    </>
  )
}
