import { Icon } from './Icon.jsx'
import { PUZZLES, dailyPuzzle, dateKey, puzzleThemeNames, solutionSan, sideToMove, themeChoices } from '../puzzles/puzzles.js'

const LEVELS = { 1: 'Easy', 2: 'Medium', 3: 'Hard' }

function Record({ stats }) {
  const solved = Object.keys(stats.solved).length
  return (
    <dl className="kf-puzzle-record">
      <div><dt>Streak</dt><dd>{stats.streak}</dd></div>
      <div><dt>Best streak</dt><dd>{stats.best}</dd></div>
      <div><dt>Solved</dt><dd>{solved} of {PUZZLES.length}</dd></div>
    </dl>
  )
}

function ThemeFilter({ theme, onTheme }) {
  return (
    <label className="kf-puzzle-theme">
      Theme
      <select value={theme} onChange={e => onTheme(e.target.value)}>
        <option value="all">All themes ({PUZZLES.length})</option>
        {themeChoices().map(t => <option key={t.id} value={t.id}>{t.name} ({t.count})</option>)}
      </select>
    </label>
  )
}

function feedbackText(puzzle, def) {
  if (puzzle.status === 'solved') return puzzle.mistakes === 0 && !puzzle.hinted ? 'Solved! That counts toward your streak.' : 'Solved.'
  if (puzzle.status === 'gaveup') return `Solution: ${solutionSan(def).join(' ')}`
  if (puzzle.busy) return 'Correct. Watch the reply.'
  if (puzzle.feedback === 'wrong') return 'That is not the best move. Try again.'
  if (puzzle.feedback === 'correct') return 'Correct! Keep going.'
  return `Find the best move for ${sideToMove(def)}.`
}

export function PuzzlePanel({ active, puzzle, def, stats, theme, blocked, onTheme, onStart, onHint, onSolution, onSkip, onNext, onExit }) {
  if (!active || !puzzle || !def) {
    return (
      <div className="kf-puzzles">
        <h3><Icon name="bulb" />Tactics puzzles</h3>
        <p className="kf-note">Find the best move. {PUZZLES.length} puzzles, found and checked by the engine. A wrong move, a hint or a peek at the solution ends your streak or keeps it from growing.</p>
        <Record stats={stats} />
        <ThemeFilter theme={theme} onTheme={onTheme} />
        {blocked && <p className="kf-note" role="status">Finish or resign your current game first, then come back to the puzzles.</p>}
        <div className="kf-row">
          <button type="button" className="primary" disabled={blocked} onClick={() => onStart()}>
            {stats.attempts ? 'Continue puzzles' : 'Start puzzles'}
          </button>
          <button type="button" disabled={blocked} onClick={() => onStart(dailyPuzzle().id)}>
            {stats.daily === dateKey() ? 'Daily puzzle (solved)' : 'Daily puzzle'}
          </button>
        </div>
      </div>
    )
  }
  const finished = puzzle.status !== 'solving'
  return (
    <div className="kf-puzzles">
      <h3>{def.title} <span className="kf-chip-level">{LEVELS[def.level]}</span></h3>
      <p className={`kf-puzzle-feedback ${puzzle.status === 'solved' ? 'good' : puzzle.feedback === 'wrong' ? 'bad' : ''}`} role="status" aria-live="polite">
        {feedbackText(puzzle, def)}
      </p>
      {finished && <p className="kf-note">Themes: {puzzleThemeNames(def).join(', ')}</p>}
      <Record stats={stats} />
      {finished && <ThemeFilter theme={theme} onTheme={onTheme} />}
      <div className="kf-row">
        {!finished && <button type="button" onClick={onHint} disabled={puzzle.busy} title="Show the move (H)"><Icon name="bulb" />Hint</button>}
        {!finished && <button type="button" onClick={onSolution} disabled={puzzle.busy}><Icon name="eye" />Show solution</button>}
        {!finished && <button type="button" onClick={onSkip} disabled={puzzle.busy}><Icon name="next" />Skip</button>}
        {finished && <button type="button" className="primary" onClick={onNext}><Icon name="next" />Next puzzle</button>}
        <button type="button" onClick={onExit}><Icon name="x" />Exit puzzles</button>
      </div>
    </div>
  )
}
