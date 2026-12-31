import { attachAccuracy } from '../progress.js'
import { TIME_CONTROLS, tcById } from '../timeControls.js'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Game } from '../engine/game.js'
import { Position } from '../engine/position.js'
import { moveToSan } from '../engine/san.js'
import { parseTypedMove } from '../engine/entry.js'
import { runReview } from '../engine/review.js'
import { parseSquare, squareName, QUEEN } from '../engine/constants.js'
import { PUZZLES, cleanPuzzleStats, cleanTheme, judgeMove, pickPuzzle, recordGaveUp, recordMistake, recordSolved, uciToMove } from '../puzzles/puzzles.js'
import { cleanAppearance, upgradeLook, LOOK } from '../ui/appearance.js'
import { openingFor } from '../engine/openings.js'
import { START_FEN, WHITE, BLACK, F_KCASTLE, F_QCASTLE, F_PROMO } from '../engine/constants.js'
import { levelById } from '../engine/levels.js'
import { AiClient } from '../ai.js'
import { load, save, remove } from '../storage.js'
import { playSound } from '../sound.js'
import { readShareHash } from '../share.js'
import { cleanStats, emptyStats, outcomeFor, recordResult, statsFromArchive } from '../stats.js'

export { TIME_CONTROLS, tcById }

export const DEFAULT_SETTINGS = { look: LOOK, theme: 'dusk', pieceSet: 'classic', outlinePieces: false, mode: 'dark', effects: true, premoves: true, sound: true, hints: true, coords: true, evalBar: false, engineRoom: false, autoFlip: false }
export const DEFAULT_SETUP = { mode: 'computer', color: 'w', level: 3, tcId: 'rapid-10' }

export const HINTS_PER_SIDE = 3
export const REVIEW_DEPTH = 8
export const REVIEW_MS = 150 // per position
const freshHints = () => ({ w: HINTS_PER_SIDE, b: HINTS_PER_SIDE })
const validHints = h => h && Number.isInteger(h.w) && Number.isInteger(h.b) && h.w >= 0 && h.b >= 0 && h.w <= HINTS_PER_SIDE && h.b <= HINTS_PER_SIDE

// only these games are saved as "in progress"; analysis and puzzles must never touch that save
const isPlayed = mode => mode === 'computer' || mode === 'local'

function restoreActive() {
  const saved = load('active', null)
  if (!saved || !saved.session) return null
  try {
    const game = Game.fromMoves(saved.startFen, saved.moves)
    if (game.result) return null
    return { game, session: saved.session, clock: saved.clock, hints: validHints(saved.hints) ? saved.hints : freshHints() }
  } catch {
    remove('active')
    return null
  }
}

function loadArchive() {
  const saved = load('archive', [])
  return Array.isArray(saved) ? saved.filter(a => a && typeof a === 'object') : []
}

function analysisSession(g) {
  return { id: Date.now().toString(36), mode: 'analysis', humanColor: 'w', level: 3, tc: tcById('none'), names: { w: g.headers?.White || 'White', b: g.headers?.Black || 'Black' } }
}

// A share link in the address bar wins over a saved game. The saved game is left alone in
// storage, so it still resumes on the next normal visit.
function readShared() {
  if (typeof window === 'undefined') return null
  const r = readShareHash(window.location.hash)
  if (!r) return null
  if (r.error) return { error: true }
  try { return { game: Game.fromPgn(r.pgn) } } catch { return { error: true } }
}

const clearHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search)
const SHARE_OK = 'Shared game loaded into the analysis board'
const SHARE_BAD = 'That share link could not be read'

export function useChessApp() {
  const [shared] = useState(readShared)
  const sharedGame = shared && shared.game ? shared.game : null
  const [boot] = useState(() => (sharedGame ? null : restoreActive()))
  const [settings, setSettings] = useState(() => cleanAppearance({ ...DEFAULT_SETTINGS, ...upgradeLook(load('settings', {})) }, DEFAULT_SETTINGS))
  const [setup, setSetup] = useState(() => ({ ...DEFAULT_SETUP, ...load('setup', {}) }))
  const [game, setGame] = useState(() => (boot ? boot.game : sharedGame || new Game()))
  const [session, setSession] = useState(() => (boot ? boot.session : sharedGame ? analysisSession(sharedGame) : null))
  const [, bump] = useReducer(x => x + 1, 0)
  const [viewPly, setViewPly] = useState(null)
  const [flipped, setFlipped] = useState(() => (boot ? boot.session.humanColor === 'b' : false))
  const [promotion, setPromotion] = useState(null)
  const [message, setMessage] = useState(() => (shared ? (shared.error ? SHARE_BAD : SHARE_OK) : null))
  const [animate, setAnimate] = useState(true)
  const [evalState, setEvalState] = useState(null)
  const [thought, setThought] = useState(null) // { id, ply, depth, nodes, score, line } of the computer's latest search
  const [archive, setArchive] = useState(loadArchive)
  const [stats, setStats] = useState(() => {
    const saved = load('stats', null)
    return saved ? cleanStats(saved) : statsFromArchive(loadArchive())
  })
  const [overDismissed, setOverDismissed] = useState(() => !!sharedGame)
  const [hintsLeft, setHintsLeft] = useState(() => (boot ? boot.hints : freshHints()))
  const [hintState, setHintState] = useState(null) // { fen, from, to }
  const [hintBusy, setHintBusy] = useState(false)
  const [review, setReview] = useState(null) // { key, status, done, total, result }
  const [puzzleStats, setPuzzleStats] = useState(() => cleanPuzzleStats(load('puzzles', null)))
  const [puzzleTheme, setPuzzleTheme] = useState(() => cleanTheme(load('puzzleTheme', 'all')))
  const [puzzle, setPuzzle] = useState(null) // { id, step, status, mistakes, hinted, busy, feedback }
  const [puzzleHint, setPuzzleHint] = useState(null) // { fen, from, to }
  const [premove, setPremove] = useState(null) // { from, to } queued while the computer thinks
  const [clockView, setClockView] = useState(() => (boot && boot.clock ? { w: boot.clock.w, b: boot.clock.b } : { w: 0, b: 0 }))

  const clock = useRef({ w: 0, b: 0, running: null, last: 0 })
  const aiRef = useRef(null)
  const evalRef = useRef(null)
  const api = useRef({})
  const settingsRef = useRef(settings)
  const moveInputRef = useRef(null)
  const puzzleTimer = useRef(0) // the pending opponent reply in a puzzle
  const toastTimer = useRef(0)
  const reviewToken = useRef(0) // bumped to cancel a running review
  const recordedRef = useRef(new Set()) // session ids already counted in the stats
  const hintsRef = useRef(boot ? boot.hints : freshHints())
  const hintToken = useRef(0) // bumped whenever a pending hint request becomes stale

  useEffect(() => { settingsRef.current = settings })

  // tidy the address bar after reading a share link and let the opening toast fade
  useEffect(() => {
    if (!shared) return undefined
    clearHash()
    toastTimer.current = setTimeout(() => setMessage(null), 3800)
  }, [shared])

  useEffect(() => () => { clearTimeout(toastTimer.current); clearTimeout(puzzleTimer.current) }, [])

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
  const puzzleDef = mode === 'puzzle' && puzzle ? PUZZLES.find(p => p.id === puzzle.id) : null
  const puzzleOpen = !!puzzleDef && puzzle.status === 'solving' && !puzzle.busy
  const canInteract = phase === 'playing' && live && !promotion && !aiToMove && (mode !== 'puzzle' || puzzleOpen)
  const orientation = phase === 'playing' && mode === 'local' && settings.autoFlip && live
    ? (game.turn === WHITE ? 'w' : 'b')
    : (flipped ? 'b' : 'w')
  const timed = !!(session && session.tc && session.tc.base > 0)
  const hintSide = mode === 'computer' ? session.humanColor : (game.turn === WHITE ? 'w' : 'b')
  const hintCount = mode === 'computer' || mode === 'local' ? hintsLeft[hintSide] : 0
  const canHint = (mode === 'computer' || mode === 'local') && canInteract && hintCount > 0 && !hintBusy
  const hint = hintState && live && hintState.fen === viewFen ? hintState : null
  // A premove: while the computer is thinking you can queue one move. It is played the moment
  // it is your turn, if it is legal by then, and dropped quietly if it is not.
  const humanSign = session && session.humanColor === 'b' ? BLACK : WHITE
  const canPremove = settings.premoves && mode === 'computer' && phase === 'playing' && live && aiToMove && !promotion
  const shownPremove = premove && canPremove ? premove : null
  const shownPuzzleHint = puzzleHint && live && puzzleHint.fen === viewFen ? puzzleHint : null

  // A review belongs to one exact game, so it disappears when the game changes.
  const gameKey = `${game.startFen}|${game.history.map(h => h.uci).join(' ')}`
  const reviewHere = review && review.key === gameKey ? review : null
  const reviewMove = reviewHere && reviewHere.status === 'done' && shownPly > 0 ? reviewHere.result.moves[shownPly - 1] : null
  const reviewArrow = reviewMove && reviewMove.bestUci && reviewMove.cls !== 'best' && reviewMove.cls !== 'good'
    ? { from: parseSquare(reviewMove.bestUci.slice(0, 2)), to: parseSquare(reviewMove.bestUci.slice(2, 4)) }
    : null
  useEffect(() => () => { reviewToken.current++ }, [gameKey])

  // ---------- helpers ----------
  const notify = text => {
    setMessage(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setMessage(null), 3800)
  }

  const persistActive = (g, sess) => {
    if (!sess || sess.mode === 'analysis' || sess.mode === 'puzzle' || g.result) return
    save('active', {
      startFen: g.startFen, moves: g.history.map(h => h.uci), session: sess,
      clock: { w: clock.current.w, b: clock.current.b },
      hints: hintsRef.current,
    })
  }

  // the clocks as they stand this instant, including the time the current turn has used
  const settleClock = () => {
    const c = clock.current
    const now = performance.now()
    if (c.running) c[c.running] = Math.max(0, c[c.running] - (now - c.last))
    c.last = now
  }

  // keeps the live game's clocks honest when we leave it or the page closes
  const saveInProgress = () => {
    if (phase !== 'playing' || !isPlayed(mode)) return
    settleClock()
    persistActive(game, session)
  }

  const finish = (g, sess) => {
    clock.current.running = null
    setPremove(null)
    if (sess.mode === 'puzzle') return // puzzles are not games: nothing to save or count
    setOverDismissed(false)
    if (isPlayed(sess.mode)) remove('active')
    setTimeout(() => playSound('end', settingsRef.current.sound), 280)
    if (sess.mode === 'computer' && g.history.length > 0 && !recordedRef.current.has(sess.id)) {
      recordedRef.current.add(sess.id)
      const outcome = outcomeFor(sess.humanColor, g.result)
      setStats(prev => { const next = recordResult(prev, sess.level, outcome); save('stats', next); return next })
    }
    if (sess.mode !== 'analysis' && g.history.length > 0) {
      const op = openingFor(g.startFen, g.history)
      const entry = {
        id: sess.id, date: new Date().toISOString(), mode: sess.mode, level: sess.level,
        white: sess.names.w, black: sess.names.b, result: g.resultToken(), reason: g.result.reason,
        plies: g.history.length, pgn: g.pgn({ White: sess.names.w, Black: sess.names.b, ...(op ? { ECO: op.eco, Opening: op.name } : {}) }),
      }
      setArchive(prev => {
        const next = [entry, ...prev.filter(x => x.id !== entry.id)].slice(0, 200)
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
    if (mode === 'puzzle') return puzzleCommit(m, viaDrag)
    setAnimate(!viaDrag)
    hintToken.current++
    const entry = game.play(m)
    afterMove(entry, game, session)
  }

  // ---------- actions ----------
  const resetHints = () => {
    clearTimeout(puzzleTimer.current) // a puzzle reply must not land on the next board
    setPremove(null) // every new game or position also clears a queued premove
    hintToken.current++
    hintsRef.current = freshHints()
    setHintsLeft(hintsRef.current)
    setHintState(null)
    setHintBusy(false)
  }

  const requestHint = async () => {
    if (!canHint) return
    const token = ++hintToken.current
    const side = hintSide
    const fen = game.fen
    setHintBusy(true)
    try {
      // level 4 searches deeply but without noise, so the hint is a genuinely good move
      const r = await evalRef.current.request({ type: 'best', startFen: game.startFen, moves: game.history.map(h => h.uci), level: 4 })
      if (token !== hintToken.current) return
      const m = r.move && game.pos.findMove(r.move.from, r.move.to, r.move.promo)
      if (!m) { notify('No hint is available here'); return }
      hintsRef.current = { ...hintsRef.current, [side]: hintsRef.current[side] - 1 }
      setHintsLeft(hintsRef.current)
      setHintState({ fen, from: m.from, to: m.to })
      persistActive(game, session)
      const left = hintsRef.current[side]
      notify(`Hint: ${moveToSan(game.pos, m)}. ${left} ${left === 1 ? 'hint' : 'hints'} left.`)
    } catch {
      if (token === hintToken.current) notify('Could not reach the engine')
    } finally {
      if (token === hintToken.current) setHintBusy(false)
    }
  }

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
    resetHints()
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
    resetHints()
    if (isPlayed(mode)) remove('active')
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
    const fen = game.startFen === START_FEN ? undefined : game.startFen // keep a custom position
    startGame({ mode: session.mode, color: swapped, level: session.level, tcId: session.tc.id, fen })
  }

  // Picks the saved game back up after a visit to the analysis board or the puzzles.
  const resumeGame = () => {
    const saved = restoreActive()
    if (!saved) return
    const { game: g, session: sess } = saved
    const ms = sess.tc.base * 1000
    const w = saved.clock?.w ?? ms, b = saved.clock?.b ?? ms
    resetHints()
    hintsRef.current = saved.hints
    setHintsLeft(saved.hints)
    clock.current = { w, b, running: sess.tc.base && g.history.length ? (g.turn === WHITE ? 'w' : 'b') : null, last: performance.now() }
    setClockView({ w, b })
    setGame(g)
    setSession(sess)
    setViewPly(null)
    setFlipped(sess.humanColor === 'b')
    setPromotion(null)
    setEvalState(null)
    setOverDismissed(false)
    setPuzzle(null)
  }

  const loadGame = (g, label) => {
    const sess = analysisSession(g)
    saveInProgress() // loading something to look at never deletes the game being played
    resetHints()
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

  // A share link opened while the app is running. A game in progress stays saved in storage.
  const loadShared = g => {
    const inProgress = phase === 'playing' && mode !== 'analysis'
    loadGame(g, inProgress ? `${SHARE_OK}. Your game in progress is saved.` : SHARE_OK)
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

  const resetStats = () => { const e = emptyStats(); setStats(e); save('stats', e) }

  const tryMove = (from, to, { drag = false } = {}) => {
    if (canPremove) {
      if (!premoveMoves(from).some(m => m.to === to)) { playSound('illegal', settings.sound); return false }
      setPremove({ from, to })
      notify(`Premove ${squareName(from)} to ${squareName(to)}. Press Escape to cancel.`)
      return true
    }
    if (!canInteract) return false
    const options = game.movesFrom(from).filter(m => m.to === to)
    if (!options.length) { playSound('illegal', settings.sound); return false }
    if (options.some(m => m.promo)) {
      setPromotion({ from, to, color: game.turn === WHITE ? 'w' : 'b', drag })
      return true
    }
    return commit(options[0], drag) !== false
  }

  // Typed move entry: returns { ok } or { ok: false, message } for the move field to show.
  const playTyped = text => {
    if (phase !== 'playing') return { ok: false, message: 'The game is over' }
    if (!live) return { ok: false, message: 'Go to the latest position to make a move' }
    if (aiToMove) return { ok: false, message: 'Wait for the computer to move' }
    if (promotion) return { ok: false, message: 'Choose a promotion piece first' }
    const r = parseTypedMove(game.pos, text)
    if (!r.move) return { ok: false, message: r.message }
    commit(r.move, false)
    return { ok: true }
  }

  // ---------- puzzles ----------
  const updatePuzzleStats = fn => setPuzzleStats(prev => { const next = fn(prev); save('puzzles', next); return next })

  const startPuzzle = id => {
    if (phase === 'playing' && mode !== 'analysis' && mode !== 'puzzle') { notify('Finish your current game first'); return }
    clearTimeout(puzzleTimer.current)
    const def = (id && PUZZLES.find(p => p.id === id)) || pickPuzzle(puzzleStats, puzzle && puzzle.id, Math.random, puzzleTheme)
    const g = new Game(def.fen)
    const side = g.turn === WHITE ? 'w' : 'b'
    const sess = { id: Date.now().toString(36), mode: 'puzzle', humanColor: side, level: 3, tc: tcById('none'), names: { w: 'White', b: 'Black' } }
    resetHints()
    clock.current.running = null
    setGame(g)
    setSession(sess)
    setViewPly(null)
    setFlipped(side === 'b')
    setPromotion(null)
    setEvalState(null)
    setOverDismissed(true)
    setAnimate(true)
    setPuzzleHint(null)
    setPuzzle({ id: def.id, step: 0, status: 'solving', mistakes: 0, hinted: false, busy: false, feedback: null })
    playSound('start', settingsRef.current.sound)
  }

  const choosePuzzleTheme = id => {
    const next = cleanTheme(id)
    setPuzzleTheme(next)
    save('puzzleTheme', next)
  }

  const puzzleCommit = (m, viaDrag) => {
    if (!puzzleOpen) return false
    const verdict = judgeMove(game.pos, puzzleDef, puzzle.step, m)
    if (verdict === 'wrong') {
      playSound('illegal', settingsRef.current.sound)
      if (puzzle.mistakes === 0) updatePuzzleStats(recordMistake) // the streak ends on the first mistake
      setPuzzle(p => ({ ...p, mistakes: p.mistakes + 1, feedback: 'wrong' }))
      setPuzzleHint(null)
      return false
    }
    setAnimate(!viaDrag)
    setPuzzleHint(null)
    const entry = game.play(m)
    afterMove(entry, game, session)
    if (verdict === 'solved') {
      const clean = puzzle.mistakes === 0 && !puzzle.hinted
      updatePuzzleStats(s => recordSolved(s, puzzle.id, { clean }))
      setPuzzle(p => ({ ...p, status: 'solved', feedback: 'solved' }))
      return true
    }
    // the opponent answers after a short pause
    const reply = puzzleDef.solution[puzzle.step + 1]
    setPuzzle(p => ({ ...p, step: p.step + 2, busy: true, feedback: 'correct' }))
    puzzleTimer.current = setTimeout(() => {
      const rm = uciToMove(game.pos, reply)
      if (rm) { setAnimate(true); afterMove(game.play(rm), game, session) }
      setPuzzle(p => (p ? { ...p, busy: false } : p))
    }, 550)
    return true
  }

  const puzzleHintAction = () => {
    if (!puzzleOpen) return
    const m = uciToMove(game.pos, puzzleDef.solution[puzzle.step])
    if (!m) return
    setPuzzleHint({ fen: game.fen, from: m.from, to: m.to })
    setPuzzle(p => ({ ...p, hinted: true }))
  }

  const showPuzzleSolution = () => {
    if (!puzzleOpen) return
    const m = uciToMove(game.pos, puzzleDef.solution[puzzle.step])
    if (m) setPuzzleHint({ fen: game.fen, from: m.from, to: m.to })
    updatePuzzleStats(recordGaveUp)
    setPuzzle(p => ({ ...p, status: 'gaveup' }))
  }

  const skipPuzzle = () => {
    if (!puzzleOpen) return
    updatePuzzleStats(recordGaveUp)
    startPuzzle()
  }

  const exitPuzzles = () => {
    clearTimeout(puzzleTimer.current)
    setPuzzle(null)
    setPuzzleHint(null)
    newGame()
  }

  const startReview = async () => {
    if (reviewHere && reviewHere.status === 'running') return
    const key = gameKey
    const token = ++reviewToken.current
    const startFen = game.startFen
    const moves = game.history.map(h => h.uci)
    setReview({ key, status: 'running', done: 0, total: moves.length + 1 })
    const client = new AiClient() // its own worker, so the eval bar and hints keep working
    const current = () => token === reviewToken.current
    try {
      const result = await runReview({
        startFen, moves,
        analyse: so_far => client.request({ type: 'analyse', startFen, moves: so_far, depth: REVIEW_DEPTH, timeMs: REVIEW_MS }),
        onProgress: done => { if (current()) setReview(r => (r && r.key === key ? { ...r, done } : r)) },
        isCancelled: () => !current(),
      })
      if (result && current()) {
        setReview({ key, status: 'done', done: moves.length + 1, total: moves.length + 1, result })
        setArchive(prev => {
          const fens = [startFen, ...game.history.map(h => h.fen)]
          const mistakes = result.moves.flatMap((m, i) => (m.bestUci && (m.cls === 'mistake' || m.cls === 'blunder') ? [{ fen: fens[i], uci: m.bestUci, san: m.san, side: m.color }] : []))
          const next = attachAccuracy(prev, key, result.accuracy, mistakes)
          if (next !== prev) save('archive', next)
          return next
        })
      }
    } catch {
      if (current()) setReview({ key, status: 'error' })
    } finally {
      client.terminate()
    }
  }

  const cancelReview = () => { reviewToken.current++; setReview(null) }

  const choosePromotion = piece => {
    if (!promotion) return
    const m = game.pos.findMove(promotion.from, promotion.to, piece)
    const viaDrag = promotion.drag
    setPromotion(null)
    if (m) commit(m, viaDrag)
  }

  // Where a piece could go if it were your move now. Checks are ignored here and tested when
  // the premove is actually played.
  const premoveMoves = sq => {
    const pos = new Position(game.fen)
    pos.turn = humanSign
    pos.ep = -1
    return pos.pseudoMoves().filter(m => m.from === sq)
  }

  const targetsFor = sq => {
    if (canPremove) {
      const seen = new Map()
      for (const m of premoveMoves(sq)) seen.set(m.to, { to: m.to, capture: m.captured !== 0 })
      return [...seen.values()]
    }
    if (!canInteract) return []
    const seen = new Map()
    for (const m of game.movesFrom(sq)) seen.set(m.to, { to: m.to, capture: m.captured !== 0 })
    return [...seen.values()]
  }

  const undo = () => {
    setPremove(null)
    if (!session || (game.result && mode !== 'analysis') || !plies) return
    hintToken.current++
    setHintBusy(false)
    settleClock() // a takeback does not refund thinking time
    game.undo()
    while (mode === 'computer' && game.turn !== humanColor && game.history.length > 0) game.undo()
    const c = clock.current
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
      // the game may have ended or been replaced while the engine was thinking
      if (api.current.game !== game || game.result) return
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
  useEffect(() => { api.current = { game, saveInProgress, cancelPremove: () => setPremove(null), commit, finish, goTo, flip, shownPly, plies, requestHint: mode === 'puzzle' ? puzzleHintAction : requestHint, loadShared, notify, moveInputRef } })

  // ---------- premove: play it as soon as it is our turn ----------
  useEffect(() => {
    if (!premove || aiToMove || phase !== 'playing' || mode !== 'computer' || !live || promotion) return undefined
    const t = setTimeout(() => {
      setPremove(null)
      const m = game.legalMoves().find(x => x.from === premove.from && x.to === premove.to && (!x.promo || x.promo === QUEEN))
      if (m) api.current.commit(m, false)
      else api.current.notify('Premove cancelled, it is not legal any more')
    }, 120)
    return () => clearTimeout(t)
  }, [premove, aiToMove, phase, mode, live, promotion, game, plies])

  // ---------- share links opened while the app is running ----------
  useEffect(() => {
    const onHash = () => {
      const r = readShared()
      if (!r) return
      clearHash()
      if (r.game) api.current.loadShared(r.game)
      else api.current.notify(SHARE_BAD)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // ---------- save the clocks when the page is closed or hidden ----------
  useEffect(() => {
    const onHide = () => api.current.saveInProgress()
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [])

  // ---------- computer moves ----------
  useEffect(() => {
    if (!aiToMove) return
    let cancelled = false
    const started = performance.now()
    // when the game is timed, tell the engine how much time it has so it can budget
    const c = clock.current
    const side = game.turn === WHITE ? 'w' : 'b'
    const engineClock = timed ? { ms: c[side] - (c.running === side ? performance.now() - c.last : 0), incMs: (session.tc.inc || 0) * 1000 } : null
    const watch = settingsRef.current.engineRoom
    const where = { id: session.id, ply: plies }
    aiRef.current.request({
      type: 'best', startFen: game.startFen, moves: game.history.map(h => h.uci), level: session.level, clock: engineClock, watch,
    }, p => { if (!cancelled) setThought({ ...where, ...p }) }).then(r => {
      if (cancelled || !r.move) return
      if (watch) setThought(t => (t && t.id === where.id && t.ply === plies && t.line ? { ...t, nodes: r.nodes } : { ...where, book: r.book, forced: r.forced, nodes: r.nodes }))
      const wait = Math.max(0, 450 - (performance.now() - started))
      setTimeout(() => {
        if (cancelled) return
        const m = game.pos.findMove(r.move.from, r.move.to, r.move.promo)
        if (m) api.current.commit(m, false)
      }, wait)
    }).catch(() => { if (!cancelled) notify('The engine hit an error. Try undo or a new game.') })
    return () => { cancelled = true }
  }, [aiToMove, plies, game, session, timed])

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
    if (!(settings.evalBar || session?.mode === 'analysis') || !session || session.mode === 'puzzle') return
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
      if (e.defaultPrevented) return // the focused control already used this key
      const tag = e.target && e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return
      const a = api.current
      if (e.key === 'ArrowLeft') { e.preventDefault(); a.goTo(a.shownPly - 1) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); a.goTo(a.shownPly + 1) }
      else if (e.key === 'ArrowUp' || e.key === 'Home') { e.preventDefault(); a.goTo(0) }
      else if (e.key === 'ArrowDown' || e.key === 'End') { e.preventDefault(); a.goTo(a.plies) }
      else if (e.key === 'f' || e.key === 'F') a.flip()
      else if (e.key === 'Escape') a.cancelPremove()
      else if (e.key === 'h' || e.key === 'H') a.requestHint()
      else if (e.key === '/' && a.moveInputRef.current) { e.preventDefault(); a.moveInputRef.current.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const material = game.material()
  const canResume = phase === 'setup' && !!restoreActive()
  const evalScore = evalState && evalState.key === viewFen ? evalState.score : null

  // the search for the move being chosen, or for the one just played
  const thoughtHere = thought && thought.id === session?.id && (thought.ply === plies || (!aiToMove && thought.ply === plies - 1)) ? thought : null

  return {
    settings, setup, session, game, phase, mode, plies, live, shownPly, viewPos, lastMove, checkSq,
    orientation, canInteract, aiToMove, timed, clockView, promotion, message, animate, evalScore, thought: thoughtHere,
    archive, stats, material, overDismissed, humanColor, hint, review: reviewHere, reviewArrow,
    puzzleHint: shownPuzzleHint, puzzle, puzzleDef, puzzleStats, puzzleTheme,
    premove: shownPremove, canPremove, humanSign, canResume,
    hintInfo: { available: canHint, left: hintCount }, moveInputRef,
    actions: {
      startGame, newGame, resumeGame, rematch, tryMove, choosePromotion, cancelPromotion: () => setPromotion(null),
      targetsFor, undo, resign, offerDraw, agreeDraw, goTo, flip, updateSettings, updateSetup,
      importPgn, importFen, analyseCurrent, reviewArchived, deleteArchived, clearArchive, resetStats,
      dismissOver: () => setOverDismissed(true), notify, requestHint, playTyped, startReview, cancelReview,
      startPuzzle, choosePuzzleTheme, puzzleHint: puzzleHintAction, showPuzzleSolution, skipPuzzle, exitPuzzles,
    },
  }
}
