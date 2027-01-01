import { cloneElement, useEffect, useState } from 'react'
import { useChessApp, tcById } from './hooks/useChessApp.js'
import { Board } from './ui/Board.jsx'
import { PlayerBar } from './ui/PlayerBar.jsx'
import { EvalBar } from './ui/EvalBar.jsx'
import { MovePanel } from './ui/MovePanel.jsx'
import { SetupPanel } from './ui/SetupPanel.jsx'
import { GamesPanel } from './ui/GamesPanel.jsx'
import { SettingsPanel } from './ui/SettingsPanel.jsx'
import { Confetti } from './ui/Confetti.jsx'
import { StatsPanel } from './ui/StatsPanel.jsx'
import { PuzzlePanel } from './ui/PuzzlePanel.jsx'
import { BoardEditor } from './ui/BoardEditor.jsx'
import { ConfirmDialog, GameOver } from './ui/Dialogs.jsx'
import { Piece } from './ui/pieces.jsx'
import { PieceSetContext } from './ui/pieceSet.js'
import { Icon } from './ui/Icon.jsx'
import { levelById } from './engine/levels.js'
import { WHITE } from './engine/constants.js'
import { MATE } from './engine/search.js'
import { openingFor } from './engine/openings.js'
import { announcementFor } from './ui/announce.js'
import { reviewNote } from './ui/reviewText.js'
import { useRoute } from './useRoute.js'
import { ReplayBar } from './ui/ReplayBar.jsx'
import { Train } from './ui/Train.jsx'
import { MoveFx } from './ui/MoveFx.jsx'
import { Skyline } from './ui/Skyline.jsx'
import { Explainer } from './ui/Explainer.jsx'
import { EXAMPLES } from './ui/explainExamples.js'
import { EngineRoom } from './ui/EngineRoom.jsx'
import './chess.css'

export const APP_NAME = 'Knightfall'

const TABS = [['play', 'Play', 'play'], ['puzzles', 'Puzzles', 'bulb'], ['train', 'Train', 'bolt'], ['games', 'Games', 'copy'], ['stats', 'Stats', 'chart'], ['settings', 'Settings', 'gear']]

function statusLine(app) {
  const { phase, mode, game, aiToMove, session, shownPly, live } = app
  if (phase === 'setup') return 'Choose how you want to play'
  if (phase === 'over') return 'Game over'
  if (!live) return `Reviewing move ${shownPly} of ${game.history.length}`
  if (aiToMove) return `${levelById(session.level).name} is thinking${app.premove ? '. Premove set, Escape cancels it' : app.canPremove ? '. You can queue a premove' : ''}`
  if (game.inCheck) return `${game.turn === WHITE ? 'White' : 'Black'} is in check`
  if (mode === 'computer') return 'Your move'
  return `${game.turn === WHITE ? 'White' : 'Black'} to move`
}

const PageHead = ({ title, children }) => <header className="kf-pagehead"><h2>{title}</h2><p>{children}</p></header>

export default function ChessApp({ embedded = false, friend = null, account = null, rated = null, community = null, profile = null }) {
  const app = useChessApp()
  const { settings, setup, session, game, phase, mode, orientation, actions } = app
  const [route, setTab] = useRoute()
  const tab = route.tab === 'profile' && !profile ? 'play' : route.tab
  const watching = tab === 'games' && route.id
  const home = tab === 'play' && phase === 'setup' && mode !== 'puzzle'
  const [editor, setEditor] = useState(null) // { fen } while the board editor is open
  const [confirm, setConfirm] = useState(null)
  const [statsView, setStatsView] = useState('computer')

  // "Game review" on an online result lands here with the game already loaded
  useEffect(() => {
    if (mode !== 'analysis' || !sessionStorage.getItem('kf-review')) return
    const timer = setTimeout(() => { sessionStorage.removeItem('kf-review'); actions.startReview() }, 0)
    return () => clearTimeout(timer)
  }, [mode, session?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // #games/<id> opens that saved game, also after a reload
  useEffect(() => {
    if (watching) actions.reviewArchived(route.id)
  }, [watching, route.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (watching && mode === 'analysis') actions.goTo(0)
  }, [session?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const showEval = settings.evalBar || mode === 'analysis'

  // before a game starts the board previews the colour the player picked
  const boardOrientation = phase === 'setup' ? (setup.mode === 'computer' && setup.color === 'b' ? 'b' : 'w') : orientation
  const topColor = boardOrientation === 'w' ? 'b' : 'w'

  const previewNames = setup.mode === 'computer'
    ? (setup.color === 'b' ? { w: `Computer (${levelById(setup.level).name})`, b: 'You' } : { w: 'You', b: `Computer (${levelById(setup.level).name})` })
    : { w: 'White', b: 'Black' }
  const names = session ? session.names : previewNames
  const tc = session ? session.tc : tcById(setup.tcId)
  const showClocks = tc.base > 0 && mode !== 'analysis'
  const clockOf = c => (session ? app.clockView[c] : tc.base * 1000)
  const turnColor = game.turn === WHITE ? 'w' : 'b'
  const opening = openingFor(game.startFen, game.history.slice(0, app.shownPly))

  const bar = c => {
    const material = app.material
    const own = material.captured[c]
    const diff = material.balance * (c === 'w' ? 1 : -1)
    return (
      <PlayerBar
        key={c}
        name={names[c]}
        color={c}
        captured={own}
        advantage={diff > 0 ? diff : 0}
        clockMs={clockOf(c)}
        timed={showClocks}
        active={phase === 'playing' && turnColor === c}
        thinking={app.aiToMove && turnColor === c}
        low={showClocks && session && phase === 'playing' && clockOf(c) < 10000}
      />
    )
  }

  const evalScore = game.result && game.result.reason === 'checkmate' && app.live
    ? (game.result.winner === 'w' ? MATE : -MATE)
    : app.evalScore

  return (
    <div className={`kf${embedded ? ' embedded' : ''}`} data-mode={settings.mode} data-theme={settings.theme} data-pieces={settings.pieceSet} data-piece-style={settings.outlinePieces ? 'outline' : 'solid'} data-eval={showEval ? 'on' : 'off'}>
      <PieceSetContext.Provider value={settings.pieceSet}>
      <nav className="kf-top" aria-label="Main">
        {!embedded && (
          <div className="kf-home">
            <Piece type="n" color="w" className="kf-logo" />
            <span className="kf-brand">{APP_NAME}</span>
          </div>
        )}
        <div className="kf-tabs" role="tablist">
          {[...TABS, ...(profile ? [['profile', 'Profile', 'user']] : [])].map(([id, label, icon]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { setEditor(null); setTab(id) }}>
              <Icon name={icon} />{label}
            </button>
          ))}
        </div>
        {!embedded && account}
      </nav>

      <div className={`kf-layout${home && !editor ? ' home' : ''}${tab === 'engine' && !editor ? ' explain' : ''}`}>
        {editor || tab === 'engine' ? (
          <BoardEditor
            key={editor ? 'editor' : 'engine'}
            initialFen={editor ? editor.fen : session && mode !== 'puzzle' ? app.viewPos.fen() : EXAMPLES[0].fen}
            panel={editor ? null : (result, load) => <Explainer result={result} load={load} />}
            canStart={!(phase === 'playing' && mode !== 'analysis' && mode !== 'puzzle')}
            notify={actions.notify}
            onClose={() => { setEditor(null); if (tab === 'engine') setTab('play') }}
            onPlay={fen => { actions.startGame({ ...setup, mode: 'computer', fen }); setEditor(null); setTab('play') }}
            onAnalyse={fen => { const r = actions.importFen(fen); if (r.ok) { setEditor(null); setTab('play') } }}
          />
        ) : tab === 'profile' && profile ? (
          <main className="kf-profilepage">{cloneElement(profile, { local: { stats: app.stats, puzzles: app.puzzleStats } })}</main>
        ) : tab === 'train' ? (
          <main className="kf-profilepage"><PageHead title="Training room">Race the clock, replay your own mistakes, or drill an opening until it sticks.</PageHead><Train archive={app.archive} settings={settings} /></main>
        ) : tab === 'games' && !route.id ? (
          <main className="kf-profilepage">
            <PageHead title="Your games">Every finished game is kept on this device. Watch it again, or have the engine review it.</PageHead>
            <GamesPanel
              archive={app.archive}
              game={game}
              session={session}
              notify={actions.notify}
              onWatch={id => setTab('games', id)}
              onReview={id => { sessionStorage.setItem('kf-review', '1'); setTab('games', id) }}
              onDelete={actions.deleteArchived}
              onClear={() => setConfirm('clear')}
              onEditor={() => setEditor({ fen: game.fen })}
              onImportPgn={t => { const r = actions.importPgn(t); if (r.ok) setTab('play'); return r }}
              onImportFen={t => { const r = actions.importFen(t); if (r.ok) setTab('play'); return r }}
            />
          </main>
        ) : tab === 'stats' ? (
          <main className="kf-profilepage">
            <PageHead title="Your progress">How you are doing against the computer and online.</PageHead>
            {community && (
              <div className="kf-seg kf-statseg" role="radiogroup" aria-label="Stats view">
                {[['computer', 'Vs computer'], ['online', 'Online']].map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={statsView === id} className={statsView === id ? 'on' : ''} onClick={() => setStatsView(id)}>{label}</button>
                ))}
              </div>
            )}
            {community && statsView === 'online' ? community : <StatsPanel stats={app.stats} onReset={() => setConfirm('stats')} archive={app.archive} puzzles={app.puzzleStats} />}
          </main>
        ) : (<>
        <section className="kf-stage" aria-label="Game board">
          {bar(topColor)}
          <div className="kf-boardline">
            {showEval && <EvalBar score={evalScore} orientation={boardOrientation} />}
            <Board
              board={app.viewPos.board}
              orientation={boardOrientation}
              lastMove={app.lastMove}
              checkSq={app.checkSq}
              turn={app.canPremove ? app.humanSign : game.turn}
              interactive={app.canInteract || app.canPremove}
              getTargets={actions.targetsFor}
              onMove={actions.tryMove}
              showCoords={settings.coords}
              hints={settings.hints}
              hint={app.hint || app.reviewArrow || app.puzzleHint}
              premove={app.premove}
              animate={app.animate}
              positionKey={`${session ? session.id : 'setup'}:${app.viewPos.fen()}`}
              promotion={app.promotion}
              onPromote={actions.choosePromotion}
              onCancelPromotion={actions.cancelPromotion}
            >
              {settings.effects && (
                <MoveFx id={app.shownPly} orientation={boardOrientation} move={game.history[app.shownPly - 1]?.move}
                  mateSq={app.live && game.result?.reason === 'checkmate' ? game.pos.kings[game.turn === WHITE ? 0 : 1] : -1} />
              )}
              {phase === 'over' && !watching && mode !== 'puzzle' && !app.overDismissed && app.live && (
                <>{game.result.winner && (mode === 'local' || game.result.winner === session.humanColor) && <Confetti />}<GameOver
                  result={game.result}
                  you={mode === 'computer' ? session.humanColor : null}
                  onReview={() => { actions.startReview(); actions.dismissOver(); setTab('play') }}
                  showRematch={mode !== 'analysis'}
                  onNew={() => { actions.newGame(); setTab('play') }}
                  onRematch={actions.rematch}
                  onAnalyse={() => { actions.analyseCurrent(); setTab('play') }}
                  onClose={actions.dismissOver}
                /></>
              )}
            </Board>
          </div>
          {bar(boardOrientation)}
          {mode === 'analysis' && <ReplayBar key={session.id} ply={app.shownPly} plies={game.history.length} onGoTo={actions.goTo} onReview={actions.startReview} reviewing={app.review?.status === 'running'} />}
        </section>

        <aside className="kf-panel">
          {home && <Skyline><h1>Your move.</h1></Skyline>}
          <div className="kf-status" role="status" aria-live="polite">{tab === 'play' ? statusLine(app) : ''}</div>

          <div className="kf-tabbody">
            {tab === 'play' && mode !== 'puzzle' && (phase === 'setup' ? (
              <SetupPanel setup={setup} onChange={actions.updateSetup} onStart={() => actions.startGame(setup)} onEditor={() => setEditor({ fen: null })} onResume={app.canResume ? actions.resumeGame : null} />
            ) : (
              <MovePanel
                game={game}
                shownPly={app.shownPly}
                phase={phase}
                mode={mode}
                canUndo={app.plies > 0 && (phase === 'playing' || mode === 'analysis')}
                onGoTo={actions.goTo}
                onFlip={actions.flip}
                onUndo={actions.undo}
                onDraw={() => (mode === 'computer' ? actions.offerDraw() : setConfirm('draw'))}
                onResign={() => setConfirm('resign')}
                onNew={() => (phase === 'playing' && mode !== 'analysis' ? setConfirm('new') : actions.newGame())}
                onRematch={actions.rematch}
                onAnalyse={actions.analyseCurrent}
                opening={opening}
                review={app.review}
                onReview={actions.startReview}
                onCancelReview={actions.cancelReview}
                moveInput={{ onSubmit: actions.playTyped, inputRef: app.moveInputRef }}
                engine={mode === 'computer' && <EngineRoom open={!!settings.engineRoom} onToggle={v => actions.updateSettings({ engineRoom: v })} thought={app.thought} thinking={app.aiToMove} onExplain={() => setTab('engine')} />}
                hint={{ enabled: mode === 'computer' || mode === 'local', available: app.hintInfo.available, left: app.hintInfo.left, onClick: actions.requestHint }}
              />
            ))}
            {watching && (
              <>
                <button type="button" className="kf-back" onClick={() => setTab('games')}><Icon name="prev" />All games</button>
                <MovePanel
                  game={game} shownPly={app.shownPly} phase={phase} mode={mode} opening={opening}
                  canUndo={false} onGoTo={actions.goTo} onFlip={actions.flip} onUndo={actions.undo}
                  onNew={() => { actions.newGame(); setTab('play') }} onRematch={actions.rematch} onAnalyse={actions.analyseCurrent}
                  review={app.review} onReview={actions.startReview} onCancelReview={actions.cancelReview}
                  moveInput={{ onSubmit: actions.playTyped, inputRef: app.moveInputRef }}
                  hint={{ enabled: false }}
                />
              </>
            )}
            {(tab === 'puzzles' || (tab === 'play' && mode === 'puzzle')) && (
              <PuzzlePanel
                active={mode === 'puzzle'}
                puzzle={app.puzzle}
                def={app.puzzleDef}
                stats={app.puzzleStats}
                theme={app.puzzleTheme}
                onTheme={actions.choosePuzzleTheme}
                blocked={phase === 'playing' && mode !== 'analysis' && mode !== 'puzzle'}
                onStart={id => { actions.startPuzzle(id); setTab('puzzles') }}
                onHint={actions.puzzleHint}
                onSolution={actions.showPuzzleSolution}
                onSkip={actions.skipPuzzle}
                onNext={() => actions.startPuzzle()}
                onExit={() => { actions.exitPuzzles(); setTab('play') }}
              />
            )}
            {tab === 'settings' && <SettingsPanel settings={settings} onChange={actions.updateSettings} />}
          </div>
          {home && (
            <div className="kf-people">
              {rated}
              {friend}
              <button type="button" className="kf-daily" onClick={() => setTab('puzzles')}><Icon name="bulb" />Solve puzzles</button>
              <button type="button" className="kf-daily" onClick={() => setTab('engine')}><Icon name="chart" />See how the engine scores</button>
            </div>
          )}
        </aside>
        </>)}
      </div>

      <div className="kf-sr" role="status" aria-live="polite" aria-atomic="true" data-testid="kf-announcer">{announcementFor(game, app.shownPly)}{app.review && app.review.status === 'done' ? ` ${reviewNote(app.review.result, app.shownPly)}` : ''}</div>

      {app.message && <div className="kf-toast" role="status">{app.message}</div>}

      {confirm === 'resign' && (
        <ConfirmDialog
          danger title="Resign this game?"
          body={mode === 'computer' ? 'The computer will be awarded the win.' : `${game.turn === WHITE ? 'White' : 'Black'} will resign and ${game.turn === WHITE ? 'Black' : 'White'} wins.`}
          confirmLabel="Resign"
          onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); actions.resign() }}
        />
      )}
      {confirm === 'draw' && (
        <ConfirmDialog
          title="Agree a draw?" body="Both players agree to end the game as a draw." confirmLabel="Agree draw"
          onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); actions.agreeDraw() }}
        />
      )}
      {confirm === 'stats' && (
        <ConfirmDialog
          danger title="Reset your stats?" body="Your win, loss and draw counts for every level go back to zero. Saved games are not affected."
          confirmLabel="Reset" onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); actions.resetStats() }}
        />
      )}
      {confirm === 'clear' && (
        <ConfirmDialog
          danger title="Delete all finished games?" body="This removes every saved game on this device. Your stats are not affected."
          confirmLabel="Delete all" onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); actions.clearArchive() }}
        />
      )}
      {confirm === 'new' && (
        <ConfirmDialog
          danger title="Leave this game?" body="Your current game will be lost. Finished games are saved, but this one is still in progress."
          confirmLabel="New game" onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); actions.newGame() }}
        />
      )}
      </PieceSetContext.Provider>
    </div>
  )
}
