# Knightfall

[![CI](https://github.com/TfxNexus/knightfall-chess/actions/workflows/ci.yml/badge.svg)](https://github.com/TfxNexus/knightfall-chess/actions/workflows/ci.yml)

**[Play it live](https://knightfall-chess-eight.vercel.app)**

![Knightfall screenshot](docs/screenshot.png)

A chess.com style chess app that runs entirely in the browser. The rules engine, the search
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
- Evaluation bar, takeback, board flip, four board themes, synthesised sound effects
- Opening names (ECO code and name, such as C60 Ruy Lopez) shown as you play, matched by position so transpositions count
- Share link: copy a URL that holds the whole game in its hash, so anyone can open the exact game in the analysis board. No server involved
- Stats tab: win, loss and draw record per difficulty, kept on this device
- Keyboard move entry: type e4, Nf3, O-O or e7e8q into the move field (press / to jump to it). A screen reader live region announces every move in plain words, including while stepping through history
- Eight board themes (including high contrast), two original piece sets (Classic and Flat) and a thin outline style for either set
- Installable PWA: works offline after the first visit and can be added to a home screen. A small service worker is written by hand and its file list is filled in at build time by `scripts/pwa.js`
- Stronger engine: a small opening book (levels Club and up), evaluation with mobility, king safety and rooks on open files, and time management that budgets the clock in timed games
- Hints: three per side per game (against the computer and in pass and play). The engine draws a blue arrow for its best move, or press H
- Analysis board: load any FEN or paste a PGN, then explore either side
- Finished games are saved locally for review; PGN export and import
- An unfinished game survives a page reload
- Works on phones: touch drag, responsive layout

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
    entry.js       Turns typed text (e4, nf3, 0-0, e7e8q) into a legal move, with clear errors
    book.js        Small opening book, matched by position, weighted random choice
    timing.js      How long the engine may think, given the clock
    openings.js    Small ECO table, looked up by position so transpositions are named too
    evaluate.js    Material, piece-square tables, pawn structure, king safety by game phase
    search.js      Iterative deepening alpha-beta with a transposition table
    ai.worker.js   Runs the search in a Web Worker so the UI never freezes
  stats.js         Win, loss and draw record per difficulty level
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

## Testing

`npm test` runs perft counts for six positions, an incremental-hash consistency check, rules tests
(mate, stalemate, castling through check, en passant, promotion, repetition, insufficient
material, undo), PGN round trips, search tests (mate in one, winning a hanging queen) and
component tests.

## Ideas for next steps

Online multiplayer over WebSockets, opening book, endgame tablebases, a stronger evaluation,
and annotating blunders in the analysis view.

## Licence

MIT
