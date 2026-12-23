# Architecture

## Layers
```
src/ui/ and src/ChessApp.jsx      components
src/hooks/useChessApp.js          game lifecycle, clocks, computer turns, persistence
src/ai.js  ->  engine/ai.worker.js  ->  engine/request.js
src/engine/                       pure rules and search
```

## Engine (`src/engine/`)
| File | Role |
|---|---|
| `position.js` | 0x88 board, legal moves, make/unmake, Zobrist hash |
| `game.js`, `san.js` | History, results, PGN, algebraic notation |
| `search.js` | Iterative deepening alpha-beta, transposition table, quiescence, null move, LMR, killers, history |
| `evaluate.js` | Material, piece-square tables, pawns (passers by phase and king distance), mobility, king safety, rooks, mop-up |
| `levels.js`, `timing.js` | Difficulty presets and time budget |
| `book.js`, `openings.js` | Opening book and ECO names |
| `review.js` | Move classification and accuracy |
| `editor.js`, `entry.js` | Board editor helpers and typed moves |
| `constants.js` | Shared constants |

## Other modules
`src/puzzles/` (data, rules and theme filter; tags come from `scripts/tag-puzzles.js`), `share.js`, `stats.js`, `storage.js`, `sound.js`, `pwa.js`.

## Request flow
`AiClient.request` posts `{type, startFen, moves, level, ...}`. `handleRequest` replays the moves, then handles `best`, `analyse` or evaluation. Scores are returned from White's point of view. If the worker fails, the same function runs on the main thread. Game review uses its own worker.

## Build
Vite builds to `dist/`; a small plugin then runs `scripts/pwa.js` to fill the service worker file list.

## Online play
`src/online/Root.jsx` routes `#online=<room>` to `OnlineGame.jsx`. `room.js` holds the pure rules, shared with `server/worker.js`. The client sends `join`, `tc`, `move` and `resign`; the server answers with the whole `state` or an `error`.

`Matchmaker` pairs signed-in players (`queue.js`) and sets up rated rooms. `Room.settle` records each finished game once and updates ratings (`rating.js`). `Leaderboard` holds the top players, and each `User` object holds a rating, history and picture. `RatedCard`, `FriendCard`, `Community`, `Profile` and `ResultModal` are the client views.

## Saved games
Only computer and pass and play games are written to `knightfall:active`. Analysis and puzzles never change it.

## Sign-in
`server/auth.js` handles `/auth/*`. `src/online/account.js` and `AccountBar.jsx` are the client. A signed-in player sends the session with `join`; guests send none.
