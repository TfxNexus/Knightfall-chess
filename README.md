# Knightfall

[![CI](https://github.com/TfxNexus/knightfall-chess/actions/workflows/ci.yml/badge.svg)](https://github.com/TfxNexus/knightfall-chess/actions/workflows/ci.yml)

**[Play it live](https://knightfall-chess-eight.vercel.app)**

![Knightfall screenshot](docs/screenshot.png)

A chess app with its own look that runs entirely in the browser. The rules engine, the search
algorithm, the piece artwork and the sound effects are all written from scratch. The only runtime
dependencies are React and React DOM.

## Features

- Play the computer at five difficulty levels, or pass and play on one device
- Full rules: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition,
  fifty-move rule, insufficient material, resignation, draw offers and timeouts
- Time controls from 1 minute bullet to 30 minute rapid, with increments
- Drag and drop or click to move, legal move hints, last move and check highlights, smooth slides
- Right-click to mark squares, right-drag to draw arrows
- Move list with figurine notation and full history navigation (arrow keys, buttons or clicking)
- Evaluation bar, takeback, board flip, synthesised sound effects
- Opening names (ECO code and name, such as C60 Ruy Lopez) shown as you play, matched by position so transpositions count
- Share link: copy a URL that holds the whole game in its hash, so anyone can open the exact game in the analysis board. No server involved
- Stats tab: win, loss and draw record per difficulty, kept on this device
- Keyboard move entry: type e4, Nf3, O-O or e7e8q into the move field (press / to jump to it). A screen reader live region announces every move in plain words, including while stepping through history
- Nine board themes (including high contrast), three original piece sets (Classic, Flat and Geometric), a thin outline style, and dark and light app themes
- Installable PWA: works offline after the first visit and can be added to a home screen. A small service worker is written by hand and its file list is filled in at build time by `scripts/pwa.js`
- Stronger engine: a small opening book (levels Club and up), evaluation with mobility, king safety, rooks and endgame terms, and time management that budgets the clock in timed games
- Measured difficulty: `npm run bench:levels` plays the five levels against each other, and the README table shows the results
- Game review: after a game (or for a loaded PGN) the engine classifies each move as best, good, inaccuracy, mistake or blunder, shows an accuracy score per side and an eval graph, marks moves in the list and draws the better move as an arrow. Reviews run in their own worker, and verdicts are also read out by the screen reader live region
- Puzzle mode: 100 tactics (mate in one to three, win material in one or two moves) with a theme filter, a find the best move flow, hints, show solution, skip and a streak that only grows on clean solves. The record is kept on this device
- Daily puzzle: the same one for everyone on a given local date, marked once you solve it. No server involved
- Online play: send a friend an invite link and play live (needs the small relay in `server/` to be deployed, see `docs/WORKFLOW.md`)
- Premoves: while the computer is thinking, queue one move (a red arrow shows it). It plays the instant it is your turn if it is still legal, and Escape cancels it. Can be switched off in settings
- Board editor: set up any position by dragging pieces from a tray or around the board, or by clicking. Drop a piece off the board to remove it. It checks the position is valid, and you can analyse it or play the computer from it
- Hints: three per side per game (against the computer and in pass and play). The engine draws a blue arrow for its best move, or press H
- Analysis board: load any FEN or paste a PGN, then explore either side
- Finished games are saved locally for review; PGN export and import
- An unfinished game survives a page reload
- Works on phones: touch drag, responsive layout
- Optional sign-in with Google or GitHub, with profile pictures and public player pages
- Rated matchmaking with server-side Elo, a leaderboard and online game history
- Online clocks kept by the server, draw offers and rematches

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine and UI tests
npm run build      # production build in dist/
npm run preview    # serve the production build
```

Requires Node 20 or newer.

## How it works

```
src/
  engine/          Pure JavaScript, no React, no dependencies
    position.js    0x88 board, legal move generation, make/unmake, Zobrist hashing
    san.js         Algebraic notation and parsing
    game.js        Move history, results, PGN import and export
    editor.js      Board editor helpers: squares to FEN, castling rights and position checks
    entry.js       Turns typed text (e4, nf3, 0-0, e7e8q) into a legal move, with clear errors
    (puzzles live in src/puzzles: data.js holds the positions, puzzles.js the rules and streak)
    review.js      Game review: winning chances, move classes, accuracy and the review loop
    book.js        Small opening book, matched by position, weighted random choice
    timing.js      How long the engine may think, given the clock
    openings.js    Small ECO table, looked up by position so transpositions are named too
    evaluate.js    Material, piece-square tables, pawn structure, king safety by game phase
    search.js      Iterative deepening alpha-beta with a transposition table
    ai.worker.js   Runs the search in a Web Worker so the UI never freezes
  stats.js         Win, loss and draw record per difficulty level
  online/          Sign-in, matchmaking, online games, profiles (server code is in server/)
  pwa.js           Registers the service worker (standalone page only)
  share.js         Encodes a game into a URL hash and reads it back
  hooks/useChessApp.js   Game lifecycle, clocks, computer turns, persistence
  ui/              Board, move list, panels and dialogs
public/sw.js       Hand-written service worker (offline support)
scripts/pwa.js     Build step that fills in the service worker's file list
```

**Move generation** generates pseudo-legal moves and rejects those that leave the king attacked.
It is validated with perft: node counts for the start position and five well known tricky
positions (Kiwipete and others) match the published values exactly. See `tests/perft.test.js`.

**Search** uses negamax with alpha-beta pruning, a transposition table, quiescence search with
delta pruning, null-move pruning, late move reductions, killer moves and the history heuristic,
with a check extension. At the strongest level it reaches around depth 9 from the opening in
under two seconds. Weaker levels search shallower and add random noise to their move choice so
they make human-like mistakes.

**Threading**: searches run in a module Web Worker. If workers are unavailable the app falls back
to searching on the main thread.

## Difficulty levels

The five levels are measured, not guessed. `npm run bench:levels` plays the levels against each
other through the same code path the app uses, then prints win rates and an Elo fit. The saved
results are in `docs/level-strength.json` and a test checks that every level beats every weaker one.

| Level | Beginner | Casual | Club | Strong | Master |
|---|---|---|---|---|---|
| Casual | 92% | | | |
| Club | 100% | 92% | | |
| Strong | 100% | 100% | 94% | |
| Master | 100% | 100% | 100% | 57% |

Each cell is the row level's score against the column level (wins plus half of the draws).
Each pairing is 24 games with time limits cut to a tenth, except Master against Strong, which is 20
games at 30 percent of real time because a tenth hides the gap between them. That pairing is close:
57% over 20 games is too few to separate the two with confidence. The fitted Elo numbers are only
meaningful relative to each other and cannot be compared with human ratings.

To run it yourself:

```
npm run bench:levels -- --games 8 --time-scale 0.1 --pairs 2v3,3v4 --seed 1 --out docs/level-strength.json
npm run bench:levels -- --report docs/level-strength.json
```

Results are merged into `--out`, so a long run can be split into several short ones.
Use `--time-scale 1` for real time limits (slow: a Master game can take several minutes).

`scripts/eval-match.js` plays the current engine against an older copy of it, to check that a change
to search or evaluation is not a regression.

## Puzzles

`src/puzzles/data.js` holds 100 puzzles, ordered from easiest to hardest. None were copied from a
puzzle database. They were found by the engine in weak, noisy self-play with `scripts/mine-puzzles.js`
and kept only when the solution is the single clearly best move at every step. Mates in two and
three are proven by trying every move and reply. Tests check every solution.

The mix is 39 easy, 41 medium and 20 hard. In the 21 two-move material puzzles both of your moves must be
clearly best and the material only arrives with the second. Puzzles can be filtered by theme (checkmate, win
material, fork, pin, back rank and others), and a puzzle's themes are shown once it is finished.
The tags come from `scripts/tag-puzzles.js`, and many puzzles have no specific tactic tag. Any move
that gives checkmate is accepted, even if it is not the stored one.

To check your own positions or mine more:

```
node scripts/mine-puzzles.js --fens my-positions.txt --out checked.json
node scripts/mine-puzzles.js --games 80 --seed 1 --seconds 280 --out mined.json
node scripts/mine-puzzles.js --lines --games 200 --seed 201 --seconds 270 --out lines.json
node scripts/mine-puzzles.js --mates --games 500 --seed 101 --seconds 280 --out mates.json
node scripts/tag-puzzles.js
```

## Testing

`npm test` runs perft counts for six positions, an incremental-hash consistency check, rules tests
(mate, stalemate, castling through check, en passant, promotion, repetition, insufficient
material, undo), PGN round trips, search tests (mate in one, winning a hanging queen) and
component tests.

## Ideas for next steps

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Licence

MIT

## Browser tests

`npx playwright install chromium` once, then `npm run test:e2e`.
