import { Icon } from '../ui/Icon.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../ui/Board.jsx'
import { PlayerBar } from '../ui/PlayerBar.jsx'
import { ProfileModal } from './Profile.jsx'
import { useProfile } from './useProfile.js'
import { ResultModal } from './ResultModal.jsx'
import { shareUrl } from '../share.js'
import { TimeControls } from '../ui/TimeControls.jsx'
import { PieceSetContext } from '../ui/pieceSet.js'
import { cleanAppearance } from '../ui/appearance.js'
import { load, save } from '../storage.js'
import { playSound } from '../sound.js'
import { MoveInput } from '../ui/MoveInput.jsx'
import { announcementFor } from '../ui/announce.js'
import { parseTypedMove } from '../engine/entry.js'
import { WHITE } from '../engine/constants.js'
import { moveToUci } from '../engine/san.js'
import { replay } from './room.js'
import { seatToken, session } from './account.js'

const DEFAULTS = { theme: 'green', pieceSet: 'classic', outlinePieces: false, sound: true, hints: true, coords: true }
const NAMES = { w: 'White', b: 'Black' }

export function OnlineGame({ server, room }) {
  const [state, setState] = useState(null)
  const [link, setLink] = useState('connecting') // connecting, open, full
  const [note, setNote] = useState('')
  const [promotion, setPromotion] = useState(null)
  const [now, setNow] = useState(0)
  const [closed, setClosed] = useState(null) // the round whose result window was closed
  const [viewing, setViewing] = useState(null)
  const profiles = { w: useProfile(server, state?.ids?.w), b: useProfile(server, state?.ids?.b) }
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

  // finished online games join the saved games on this device, so they can be watched and reviewed
  useEffect(() => {
    if (!state?.color || !game.result || !game.history.length) return
    const id = `online-${state.color}-${game.history.map(h => h.uci).join('')}`
    const saved = load('archive', [])
    const list = Array.isArray(saved) ? saved : []
    if (list.some(a => a.id === id)) return
    const white = state.color === 'w' ? 'You' : 'Opponent', black = state.color === 'b' ? 'You' : 'Opponent'
    save('archive', [{ id, date: new Date().toISOString(), mode: 'online', white, black, result: game.resultToken(), reason: game.result.reason, plies: game.history.length, pgn: game.pgn({ White: white, Black: black }) }, ...list].slice(0, 200))
  }, [state, game])

  // one sound per new move; joining or reconnecting stays quiet
  const heard = useRef(null)
  useEffect(() => {
    if (!state) return
    const count = game.history.length
    if (heard.current !== null && count === heard.current + 1) {
      const { move, san } = game.history[count - 1]
      playSound(/[+#]$/.test(san) ? 'check' : move.captured ? 'capture' : 'move', look.sound)
    }
    heard.current = count
  }, [state, game, look.sound])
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

  const playTyped = text => {
    const r = parseTypedMove(game.pos, text)
    if (!r.move) return { ok: false, message: r.message }
    send({ type: 'move', uci: moveToUci(r.move) })
    return { ok: true }
  }

  const material = game.material()
  // count down from what the server said, so the two computers' own clocks need not agree
  const bar = side => {
    const running = state?.running === side
    const ms = state?.clock ? state.clock[side] - (running ? Math.max(0, now - state.at) : 0) : 0
    return <PlayerBar picture={profiles[side]?.picture} onProfile={state?.ids?.[side] ? () => setViewing(state.ids[side]) : undefined} name={state?.names?.[side] || (side === color ? 'You' : 'Opponent')} color={side} captured={material.captured[side]} advantage={Math.max(0, material.balance * (side === 'w' ? 1 : -1))} clockMs={ms} timed={!!state?.clock} active={running} low={ms < 20000} />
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
  const winner = state?.resigned ? (state.resigned === 'w' ? 'b' : 'w') : game.result?.winner
  // the finished game opens on the analysis board through the same link the Share button makes
  const study = review => {
    if (review) sessionStorage.setItem('kf-review', '1')
    window.location.href = shareUrl(game.pgn({ White: state.names?.w || 'White', Black: state.names?.b || 'Black' }))
  }

  return (
    <div className="kf kf-online" data-theme={look.theme} data-pieces={look.pieceSet} data-piece-style={look.outlinePieces ? 'outline' : 'solid'} data-eval="off">
      <PieceSetContext.Provider value={look.pieceSet}>
        <div className="kf-layout">
          <section className="kf-stage" aria-label="Game board">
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
                showCoords={look.coords}
                hints={look.hints}
                animate
                positionKey={`${room}:${state?.round}:${game.history.length}`}
                promotion={promotion}
                onPromote={onPromote}
                onCancelPromotion={() => setPromotion(null)}
              />
            </div>
            {bar(color)}
          </section>
          <aside className="kf-panel">
            <div className="kf-status" role="status">{link === 'open' && `You are ${NAMES[color]}. `}{status} {note}</div>
            <div className="kf-tabbody">
              {link === 'open' && color === 'w' && !state.opponent && !game.history.length && !state.rated && (
                <div className="kf-setup"><TimeControls value={state.tc} onChange={id => send({ type: 'tc', id })} /></div>
              )}
              <ol className="kf-online-moves">
                {game.history.map((h, i) => (i % 2 ? null : <li key={i}><b>{h.san}</b><b>{game.history[i + 1]?.san}</b></li>))}
              </ol>
              {myTurn && !promotion && <MoveInput onSubmit={playTyped} />}
            </div>
            <div className="kf-actions">
              {!over && <>
                <button type="button" disabled={link !== 'open' || state.moves.length < 2 || state.drawOffer === color} onClick={() => send({ type: 'draw' })}>
                  <Icon name="users" />{state?.drawOffer === color ? 'Draw offered' : state?.drawOffer ? 'Accept draw' : 'Offer draw'}
                </button>
                <button type="button" className="danger" disabled={link !== 'open' || !seated} onClick={() => window.confirm('Resign this game?') && send({ type: 'resign' })}><Icon name="flag" />Resign</button>
              </>}
              {over && link === 'open' && <button type="button" className="primary" onClick={() => setClosed(null)}><Icon name="trophy" />Show result</button>}
              {!state?.rated && <button type="button" onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setNote('Link copied.'), () => setNote('Copy the address bar instead.'))}><Icon name="link" />Copy invite link</button>}
              <a className="kf-online-leave" href="#"><Icon name="logout" />Leave</a>
            </div>
          </aside>
        </div>
        {over && link === 'open' && closed !== state.round && (
          <ResultModal
            winner={winner} color={color} aborted={state.aborted} change={change} rematch={state.rematch}
            reason={state.resigned ? 'resign' : state.drawn ? 'agreement' : state.flagged ? 'timeout' : game.result?.reason}
            canReview={game.history.length > 0}
            onRematch={() => send({ type: 'rematch' })} onReview={() => study(true)} onAnalyse={() => study(false)}
            onClose={() => setClosed(state.round)}
          />
        )}
        <div className="kf-sr" aria-live="polite" aria-atomic="true">{announcementFor(game, game.history.length)}</div>
        {viewing && <ProfileModal server={server} id={viewing} onClose={() => setViewing(null)} />}
      </PieceSetContext.Provider>
    </div>
  )
}
