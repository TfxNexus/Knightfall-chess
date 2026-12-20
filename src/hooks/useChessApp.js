import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Game } from '../engine/game.js'
import { Position } from '../engine/position.js'
import { START_FEN, WHITE, BLACK, F_KCASTLE, F_QCASTLE, F_PROMO } from '../engine/constants.js'
import { levelById } from '../engine/levels.js'
import { AiClient } from '../ai.js'
import { load, save, remove } from '../storage.js'
import { playSound } from '../sound.js'

export const TIME_CONTROLS = [
  { id: 'bullet-1', label: '1 min', base: 60, inc: 0, group: 'Bullet' },
  { id: 'bullet-1-1', label: '1 | 1', base: 60, inc: 1, group: 'Bullet' },
  { id: 'blitz-3', label: '3 min', base: 180, inc: 0, group: 'Blitz' },
  { id: 'blitz-3-2', label: '3 | 2', base: 180, inc: 2, group: 'Blitz' },
  { id: 'blitz-5', label: '5 min', base: 300, inc: 0, group: 'Blitz' },
  { id: 'rapid-10', label: '10 min', base: 600, inc: 0, group: 'Rapid' },
  { id: 'rapid-15-10', label: '15 | 10', base: 900, inc: 10, group: 'Rapid' },
  { id: 'rapid-30', label: '30 min', base: 1800, inc: 0, group: 'Rapid' },
  { id: 'none', label: 'No limit', base: 0, inc: 0, group: 'Untimed' },
]
export const tcById = id => TIME_CONTROLS.find(t => t.id === id) || TIME_CONTROLS[8]

export const DEFAULT_SETTINGS = { theme: 'green', sound: true, hints: true, coords: true, evalBar: false, autoFlip: false }
export const DEFAULT_SETUP = { mode: 'computer', color: 'w', level: 3, tcId: 'rapid-10' }

const toast = { timer: 0 }

function restoreActive() {
  const saved = load('active', null)
  if (!saved || !saved.session) return null
  try {
    const game = Game.fromMoves(saved.startFen, saved.moves)
    if (game.result) return null
    return { game, session: saved.session, clock: saved.clock }
  } catch {
    remove('active')
    return null
  }
}

export function useChessApp() {
  const [boot] = useState(restoreActive)
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...load('settings', {}) }))
  const [setup, setSetup] = useState(() => ({ ...DEFAULT_SETUP, ...load('setup', {}) }))
  const [game, setGame] = useState(() => (boot ? boot.game : new Game()))
  const [session, setSession] = useState(() => (boot ? boot.session : null))
  const [, bump] = useReducer(x => x + 1, 0)
  const [viewPly, setViewPly] = useState(null)
  const [flipped, setFlipped] = useState(() => (boot ? boot.session.humanColor === 'b' : false))
  const [promotion, setPromotion] = useState(null)
  const [message, setMessage] = useState(null)
  const [animate, setAnimate] = useState(true)
  const [evalState, setEvalState] = useState(null)
  const [archive, setArchive] = useState(() => load('archive', []))
  const [overDismissed, setOverDismissed] = useState(false)
  const [clockView, setClockView] = useState(() => (boot && boot.clock ? { w: boot.clock.w, b: boot.clock.b } : { w: 0, b: 0 }))

  const clock = useRef({ w: 0, b: 0, running: null, last: 0 })
  const aiRef = useRef(null)
  const evalRef = useRef(null)
  const api = useRef({})
  const settingsRef = useRef(settings)

  useEffect(() => { settingsRef.current = settings })

  useEffect(() => {
    aiRef.current = new AiClient()
    evalRef.current = new AiClient()
    if (boot && boot.clock) {
      const turn = boot.game.turn === WHITE ? 'w' : 'b'
      clock.current = { w: boot.clock.w, b: boot.clock.b, running: boot.game.history.length >= 1 && boot.session.tc.base ? turn : null, last: performance.now() }
    }
    return () => { aiRef.current.terminate(); evalRef.current.terminate() }
  }, [boot])

  // ---------- derived state ----------
  const mode = session ? session.mode : null
  const humanColor = session && session.mode === 'computer' ? (session.humanColor === 'w' ? WHITE : BLACK) : null
  const phase = !session ? 'setup' : game.result ? 'over' : 'playing'
  const plies = game.history.length
  const live = viewPly === null || viewPly >= plies
  const shownPly = live ? plies : viewPly
  const viewFen = shownPly === 0 ? game.startFen : game.history[shownPly - 1].fen
  const viewPos = useMemo(() => new Position(viewFen), [viewFen])
  const lastMove = shownPly > 0 ? game.history[shownPly - 1].move : null
  const checkSq = viewPos.inCheck() ? viewPos.kings[viewPos.turn === WHITE ? 0 : 1] : -1
  const aiToMove = phase === 'playing' && mode === 'computer' && game.turn !== humanColor
  const canInteract = phase === 'playing' && live && !promotion && !aiToMove
  const orientation = phase === 'playing' && mode === 'local' && settings.autoFlip && live
    ? (game.turn === WHITE ? 'w' : 'b')
    : (flipped ? 'b' : 'w')
  const timed = !!(session && session.tc && session.tc.base > 0)

  // ---------- helpers ----------
  const notify = text => {
    setMessage(text)
    clearTimeout(toast.timer)
    toast.timer = setTimeout(() => setMessage(null), 3800)
  }

  const persistActive = (g, sess) => {
    if (!sess || sess.mode === 'analysis' || g.result) return
    save('active', {
      startFen: g.startFen, moves: g.history.map(h => h.uci), session: sess,
      clock: { w: clock.current.w, b: clock.current.b },
    })
  }

  const finish = (g, sess) => {
    clock.current.running = null
    remove('active')
    setOverDismissed(false)
    setTimeout(() => playSound('end', settingsRef.current.sound), 280)
    if (sess.mode !== 'analysis' && g.history.length > 0) {
      const entry = {
        id: sess.id, date: new Date().toISOString(), mode: sess.mode, level: sess.level,
        white: sess.names.w, black: sess.names.b, result: g.resultToken(), reason: g.result.reason,
        plies: g.history.length, pgn: g.pgn({ White: sess.names.w, Black: sess.names.b }),
      }
      setArchive(prev => {
        const next = [entry, ...prev.filter(x => x.id !== entry.id)].slice(0, 40)
        save('archive', next)
        return next
      })
    }
  }

  const afterMove = (entry, g, sess) => {
    const now = performance.now()
    const c = clock.current
    if (sess.tc && sess.tc.base > 0) {
      if (c.running) c[c.running] -= now - c.last
      if (sess.tc.inc && g.history.length >= 2) c[entry.moverColor === WHITE ? 'w' : 'b'] += sess.tc.inc * 1000
      c.running = !g.result && g.history.length >= 1 ? (g.turn === WHITE ? 'w' : 'b') : null
      c.last = now
      setClockView({ w: Math.max(0, c.w), b: Math.max(0, c.b) })
    }
    const m = entry.move
    const kind = g.result && g.result.reason === 'checkmate' ? 'check'
      : /[+#]$/.test(entry.san) ? 'check'
      : m.flags & F_PROMO ? 'promote'
      : m.flags & (F_KCASTLE | F_QCASTLE) ? 'castle'
      : m.captured ? 'capture' : 'move'
    playSound(kind, settingsRef.current.sound)
    setViewPly(null)
    bump()
    if (g.result) finish(g, sess)
    else persistActive(g, sess)
  }

  const commit = (m, viaDrag) => {
    setAnimate(!viaDrag)
    const entry = game.play(m)
    afterMove(entry, game, session)
  }

  // ---------- actions ----------
  const startGame = cfg => {
    const colour = cfg.mode === 'computer'
      ? (cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color) : 'w'
    const tc = cfg.mode === 'analysis' ? tcById('none') : tcById(cfg.tcId)
    const lvl = levelById(cfg.level)
    const g = cfg.fen ? new Game(cfg.fen) : new Game()
    const names = cfg.mode === 'computer'
      ? { w: colour === 'w' ? 'You' : `Computer (${lvl.name})`, b: colour === 'b' ? 'You' : `Computer (${lvl.name})` }
      : { w: 'White', b: 'Black' }
    const sess = { id: Date.now().toString(36), mode: cfg.mode, humanColor: colour, level: cfg.level, tc, names }
    const ms = tc.base * 1000
    clock.current = { w: ms, b: ms, running: null, last: performance.now() }
    setClockView({ w: ms, b: ms })
    setGame(g)
    setSession(sess)
    setViewPly(null)
    setFlipped(colour === 'b')
    setPromotion(null)
    setEvalState(null)
    setOverDismissed(false)
    setAnimate(true)
    if (cfg.mode !== 'analysis') {
      save('setup', { mode: cfg.mode, color: cfg.color, level: cfg.level, tcId: cfg.tcId })
      persistActive(g, sess)
    }
    playSound('start', settingsRef.current.sound)
  }

  const newGame = () => {
    remove('active')
    clock.current.running = null
    setSession(null)
    setGame(new Game())
    setViewPly(null)
    setPromotion(null)
    setFlipped(setup.color === 'b')
  }

  const rematch = () => {
    if (!session) return
    const swapped = session.mode === 'computer' ? (session.humanColor === 'w' ? 'b' : 'w') : 'w'
    startGame({ mode: session.mode, color: swapped, level: session.level, tcId: session.tc.id })
  }

  const loadGame = (g, label) => {
    const sess = { id: Date.now().toString(36), mode: 'analysis', humanColor: 'w', level: 3, tc: tcById('none'), names: { w: g.headers?.White || 'White', b: g.headers?.Black || 'Black' } }
    remove('active')
    clock.current.running = null
    setGame(g)
    setSession(sess)
    setViewPly(null)
    setFlipped(false)
    setPromotion(null)
    setEvalState(null)
    setOverDismissed(true)
    notify(label)
  }

  const importPgn = text => {
    try {
      loadGame(Game.fromPgn(text), 'Game loaded into the analysis board')
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }

  const importFen = fen => {
    try {
      loadGame(new Game(fen.trim()), 'Position loaded into the analysis board')
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }

  const analyseCurrent = () => {
    const copy = new Game(game.startFen)
    for (const h of game.history) copy.play(h.move)
    copy.headers = { White: session?.names.w, Black: session?.names.b }
    loadGame(copy, 'Analysis board ready. Play either side to explore ideas.')
    setViewPly(0)
  }

  const reviewArchived = id => {
    const item = archive.find(a => a.id === id)
    if (item) importPgn(item.pgn)
  }

  const deleteArchived = id => {
    setArchive(prev => { const next = prev.filter(a => a.id !== id); save('archive', next); return next })
  }

  const clearArchive = () => { setArchive([]); save('archive', []) }

  const tryMove = (from, to, { drag = false } = {}) => {
    if (!canInteract) return false
    const options = game.movesFrom(from).filter(m => m.to === to)
    if (!options.length) { playSound('illegal', settings.sound); return false }
    if (options.some(m => m.promo)) {
      setPromotion({ from, to, color: game.turn === WHITE ? 'w' : 'b', drag })
      return true
    }
    commit(options[0], drag)
    return true
  }

  const choosePromotion = piece => {
    if (!promotion) return
    const m = game.pos.findMove(promotion.from, promotion.to, piece)
    const viaDrag = promotion.drag
    setPromotion(null)
    if (m) commit(m, viaDrag)
  }

  const targetsFor = sq => {
    if (!canInteract) return []
    const seen = new Map()
    for (const m of game.movesFrom(sq)) seen.set(m.to, { to: m.to, capture: m.captured !== 0 })
    return [...seen.values()]
  }

  const undo = () => {
    if (!session || (game.result && mode !== 'analysis') || !plies) return
    game.undo()
    while (mode === 'computer' && game.turn !== humanColor && game.history.length > 0) game.undo()
    const c = clock.current
    c.last = performance.now()
    c.running = timed && game.history.length >= 1 ? (game.turn === WHITE ? 'w' : 'b') : null
    setViewPly(null)
    setPromotion(null)
    setAnimate(false)
    bump()
    persistActive(game, session)
  }

  const resign = () => {
    if (phase !== 'playing') return
    game.resign(mode === 'computer' ? humanColor : game.turn)
    bump()
    finish(game, session)
  }

  const agreeDraw = () => {
    if (phase !== 'playing') return
    game.agreeDraw()
    bump()
    finish(game, session)
  }

  const offerDraw = async () => {
    if (phase !== 'playing') return
    if (mode !== 'computer') { agreeDraw(); return }
    notify('Computer is considering your draw offer…')
    try {
      const r = await evalRef.current.request({ type: 'eval', startFen: game.startFen, moves: game.history.map(h => h.uci), depth: 5, timeMs: 700 })
      const forComputer = humanColor === WHITE ? -r.score : r.score
      if (game.history.length >= 20 && forComputer <= 40) { notify('Computer accepted the draw'); agreeDraw() }
      else notify(game.history.length < 20 ? 'Computer declined. It is too early for a draw.' : 'Computer declined. It thinks it is doing well.')
    } catch { notify('Could not reach the engine') }
  }

  const goTo = ply => {
    const clamped = Math.max(0, Math.min(plies, ply))
    setAnimate(Math.abs(clamped - shownPly) === 1)
    setViewPly(clamped >= plies ? null : clamped)
  }

  const updateSettings = patch => {
    setSettings(prev => { const next = { ...prev, ...patch }; save('settings', next); return next })
  }
  const updateSetup = patch => setSetup(prev => ({ ...prev, ...patch }))
  const flip = () => setFlipped(f => !f)

  // keep the latest closures reachable from long-lived effects
  useEffect(() => { api.current = { commit, finish, goTo, flip, shownPly, plies } })

  // ---------- computer moves ----------
  useEffect(() => {
    if (!aiToMove) return
    let cancelled = false
    const started = performance.now()
    aiRef.current.request({
      type: 'best', startFen: game.startFen, moves: game.history.map(h => h.uci), level: session.level,
    }).then(r => {
      if (cancelled || !r.move) return
      const wait = Math.max(0, 450 - (performance.now() - started))
      setTimeout(() => {
        if (cancelled) return
        const m = game.pos.findMove(r.move.from, r.move.to, r.move.promo)
        if (m) api.current.commit(m, false)
      }, wait)
    }).catch(() => { if (!cancelled) notify('The engine hit an error. Try undo or a new game.') })
    return () => { cancelled = true }
  }, [aiToMove, plies, game, session])

  // ---------- clocks ----------
  useEffect(() => {
    if (!timed || phase !== 'playing') return
    const id = setInterval(() => {
      const c = clock.current
      const now = performance.now()
      let w = c.w, b = c.b
      if (c.running) {
        const spent = now - c.last
        if (c.running === 'w') w -= spent; else b -= spent
        const left = c.running === 'w' ? w : b
        if (left <= 0) {
          const loser = c.running
          c[loser] = 0
          c.running = null
          game.timeout(loser === 'w' ? WHITE : BLACK)
          setClockView({ w: Math.max(0, loser === 'w' ? 0 : w), b: Math.max(0, loser === 'b' ? 0 : b) })
          bump()
          api.current.finish(game, session)
          return
        }
      }
      setClockView({ w: Math.max(0, w), b: Math.max(0, b) })
    }, 100)
    return () => clearInterval(id)
  }, [timed, phase, game, session])

  // ---------- evaluation bar ----------
  useEffect(() => {
    if (!settings.evalBar || !session) return
    let cancelled = false
    const t = setTimeout(() => {
      evalRef.current.request({
        type: 'eval', startFen: game.startFen,
        moves: game.history.slice(0, shownPly).map(h => h.uci), depth: 6, timeMs: 700,
      }).then(r => { if (!cancelled) setEvalState({ key: viewFen, score: r.score }) }).catch(() => {})
    }, 120)
    return () => { cancelled = true; clearTimeout(t) }
  }, [settings.evalBar, session, viewFen, game, shownPly])

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = e => {
      const tag = e.target && e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return
      const a = api.current
      if (e.key === 'ArrowLeft') { e.preventDefault(); a.goTo(a.shownPly - 1) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); a.goTo(a.shownPly + 1) }
      else if (e.key === 'ArrowUp' || e.key === 'Home') { e.preventDefault(); a.goTo(0) }
      else if (e.key === 'ArrowDown' || e.key === 'End') { e.preventDefault(); a.goTo(a.plies) }
      else if (e.key === 'f' || e.key === 'F') a.flip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const material = game.material()
  const evalScore = evalState && evalState.key === viewFen ? evalState.score : null

  return {
    settings, setup, session, game, phase, mode, plies, live, shownPly, viewPos, lastMove, checkSq,
    orientation, canInteract, aiToMove, timed, clockView, promotion, message, animate, evalScore,
    archive, material, overDismissed, humanColor,
    actions: {
      startGame, newGame, rematch, tryMove, choosePromotion, cancelPromotion: () => setPromotion(null),
      targetsFor, undo, resign, offerDraw, agreeDraw, goTo, flip, updateSettings, updateSetup,
      importPgn, importFen, analyseCurrent, reviewArchived, deleteArchived, clearArchive,
      dismissOver: () => setOverDismissed(true), notify,
    },
  }
}
