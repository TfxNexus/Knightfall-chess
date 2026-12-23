import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../ui/Board.jsx'
import { PlayerBar } from '../ui/PlayerBar.jsx'
import { TimeControls } from '../ui/TimeControls.jsx'
import { PieceSetContext } from '../ui/pieceSet.js'
import { cleanAppearance } from '../ui/appearance.js'
import { load } from '../storage.js'
import { WHITE } from '../engine/constants.js'
import { moveToUci } from '../engine/san.js'
import { replay } from './room.js'
import { seatToken, session } from './account.js'

const DEFAULTS = { theme: 'green', pieceSet: 'classic', outlinePieces: false }
const NAMES = { w: 'White', b: 'Black' }

export function OnlineGame({ server, room }) {
  const [state, setState] = useState(null)
  const [link, setLink] = useState('connecting') // connecting, open, full
  const [note, setNote] = useState('')
  const [promotion, setPromotion] = useState(null)
  const [now, setNow] = useState(0)
  const socket = useRef(null)
  const [look] = useState(() => cleanAppearance({ ...DEFAULTS, ...load('settings', {}) }, DEFAULTS))

  useEffect(() => {
    let timer, done = false, wait = 1000
    const connect = () => {
      const ws = new WebSocket(`${server}/room/${room}`)
      socket.current = ws
      ws.onopen = () => ws.send(JSON.stringify({ type: 'join', token: seatToken(room), session: session() || undefined }))
      ws.onmessage = e => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'error') return setNote(msg.message)
        wait = 1000
        const at = Date.now()
        setState({ ...msg, at })
        setNow(at)
        setLink('open')
        setNote('')
        setPromotion(null)
      }
      ws.onclose = e => {
        if (done) return
        if (e.code === 4000) return setLink('full')
        setLink('connecting')
        timer = setTimeout(connect, wait)
        wait = Math.min(wait * 2, 15000)
      }
    }
    connect()
    return () => { done = true; clearTimeout(timer); socket.current.close() }
  }, [server, room])

  useEffect(() => {
    if (!state?.running) return
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [state])

  const game = useMemo(() => {
    const g = replay(state?.moves || [])
    if (state?.flagged) g.timeout(state.flagged === 'w' ? WHITE : -WHITE)
    return g
  }, [state])
  const color = state?.color || 'w'
  const turn = game.turn === WHITE ? 'w' : 'b'
  const over = !!(game.result || state?.resigned || state?.aborted || state?.drawn)
  // both seats taken: the game goes on even if the other player has closed their browser
  const seated = !!(state?.seated || state?.opponent || state?.moves.length)
  const myTurn = link === 'open' && !over && seated && turn === color

  const send = msg => socket.current.send(JSON.stringify(msg))
  const options = (from, to) => game.pos.legalMoves().filter(m => m.from === from && m.to === to)
  const onMove = (from, to) => {
    const found = options(from, to)
    if (found.length > 1) setPromotion({ from, to, color })
    else if (found[0]) send({ type: 'move', uci: moveToUci(found[0]) })
  }
  const onPromote = piece => {
    const m = game.pos.findMove(promotion.from, promotion.to, piece)
    setPromotion(null)
    if (m) send({ type: 'move', uci: moveToUci(m) })
  }

  // count down from what the server said, so the two computers' own clocks need not agree
  const bar = side => {
    const running = state?.running === side
    const ms = state?.clock ? state.clock[side] - (running ? Math.max(0, now - state.at) : 0) : 0
    return <PlayerBar name={state?.names?.[side] || (side === color ? 'You' : 'Opponent')} color={side} captured={[]} advantage={0} clockMs={ms} timed={!!state?.clock} active={running} low={ms < 20000} />
  }

  let status = 'Connecting…'
  if (link === 'full') status = 'This game already has two players.'
  else if (link === 'open') {
    if (state.aborted) status = 'Game aborted. No rating change.'
    else if (state.drawn) status = 'Draw agreed.'
    else if (state.resigned) status = `${NAMES[state.resigned]} resigned.`
    else if (game.result) status = `Game over: ${game.result.reason}, ${game.resultToken()}`
    else if (!seated) status = state.rated ? 'Waiting for your opponent to connect.' : 'Waiting for your opponent. Send them this page’s link.'
    else {
      status = myTurn ? 'Your move.' : 'Your opponent is thinking.'
      if (!state.opponent) status = `${myTurn ? 'Your move. ' : ''}Your opponent has disconnected.`
    }
  }

  const change = state?.rating?.[color]
  if (change) status += ` Your rating: ${change.now} (${change.delta < 0 ? '' : '+'}${change.delta}).`

  return (
    <div className="kf kf-online" data-theme={look.theme} data-pieces={look.pieceSet} data-piece-style={look.outlinePieces ? 'outline' : 'solid'} data-eval="off">
      <PieceSetContext.Provider value={look.pieceSet}>
        <div className="kf-layout">
          <section className="kf-stage" aria-label="Game board">
            <p role="status">{link === 'open' && `You are ${NAMES[color]}. `}{status} {note}</p>
            {bar(color === 'w' ? 'b' : 'w')}
            <div className="kf-boardline">
              <Board
                board={game.pos.board}
                orientation={color}
                lastMove={game.history.at(-1)?.move || null}
                checkSq={game.inCheck ? game.pos.kings[turn === 'w' ? 0 : 1] : -1}
                turn={game.turn}
                interactive={myTurn && !promotion}
                getTargets={sq => (myTurn ? game.pos.legalMoves().filter(m => m.from === sq).map(m => ({ to: m.to, capture: m.captured !== 0 })) : [])}
                onMove={onMove}
                showCoords
                hints
                animate
                positionKey={`${room}:${state?.round}:${game.history.length}`}
                promotion={promotion}
                onPromote={onPromote}
                onCancelPromotion={() => setPromotion(null)}
              />
            </div>
            {bar(color)}
            <p>{game.history.map((h, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${h.san}`).join(' ')}</p>
            <div className="kf-row">
              {!state?.rated && <button type="button" onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setNote('Link copied.'), () => setNote('Copy the address bar instead.'))}>Copy invite link</button>}
              <button type="button" disabled={link !== 'open' || over || !seated} onClick={() => window.confirm('Resign this game?') && send({ type: 'resign' })}>Resign</button>
              {!over && <button type="button" disabled={link !== 'open' || (state.moves.length < 2) || state.drawOffer === color} onClick={() => send({ type: 'draw' })}>
                {state?.drawOffer === color ? 'Draw offered' : state?.drawOffer ? 'Accept draw' : 'Offer draw'}
              </button>}
              {over && link === 'open' && <button type="button" className="primary" disabled={state.rematch === color} onClick={() => send({ type: 'rematch' })}>
                {state.rematch === color ? 'Waiting for rematch' : state.rematch ? 'Accept rematch' : 'Rematch'}
              </button>}
              <a className="kf-online-leave" href="#">Leave</a>
            </div>
          </section>
          {link === 'open' && color === 'w' && !state.opponent && !game.history.length && (
            <aside className="kf-panel">
              <div className="kf-tabbody kf-setup">
                <TimeControls value={state.tc} onChange={id => send({ type: 'tc', id })} />
              </div>
            </aside>
          )}
        </div>
      </PieceSetContext.Provider>
    </div>
  )
}
