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
`src/puzzles/` (data, rules and theme filter; tags come from `scripts/tag-puzzles.js`), `share.js`, `stats.js`, `storage.js`, `backup.js` (one file with everything worth keeping; add new saved keys to its `KEYS`, never the session or online seats), `sound.js`, `pwa.js`.

## Request flow
`AiClient.request` posts `{type, startFen, moves, level, ...}`. `handleRequest` replays the moves, then handles `best`, `analyse` or evaluation. Scores are returned from White's point of view. If the worker fails, the same function runs on the main thread. Game review uses its own worker.

A `best` request with `watch: true` also reports each finished depth (`{depth, nodes, score, line}`) through the second argument of `AiClient.request`. The Engine room panel (`src/ui/EngineRoom.jsx`) shows it; the request is only watched while the panel is open.

## Build
Vite builds to `dist/`; a small plugin then runs `scripts/pwa.js` to fill the service worker file list.

## Explaining the engine
`explain(pos)` in `evaluate.js` runs the normal evaluation with a `parts` object that collects what each idea adds, so the page can never disagree with the search. A new evaluation term must also add to a part; a test checks that the parts add up. The page (`#engine`, `src/ui/Explainer.jsx`) is the board editor with its `panel` prop. Its search demo is the `explore` request, which also counts the unpruned tree (`tree.js`, capped at a million).

## Styling
One file, `src/chess.css`, scoped under `.kf`. The tokens come first (dark, then the light theme, then board themes), followed by shared controls, then one block per page, then the breakpoints at 1180, 960, 400 and 350px. See D-021.

## Online play
`src/online/Root.jsx` routes `#online=<room>` to `OnlineGame.jsx`. `room.js` holds the pure rules, shared with `server/worker.js`. The client sends `join`, `tc`, `move` and `resign`; the server answers with the whole `state` or an `error`.

`Matchmaker` pairs signed-in players (`queue.js`) by their rating for the chosen speed and sets up rated rooms. `Room.settle` records each finished game once and updates ratings (`rating.js`) in the room's pool (Bullet, Blitz or Rapid, from the time control's group), with each player on their own K: 48 for their first 15 rated games in that pool, then 32. Each `User` object holds `ratings` (rating and game count per pool), history and picture; the first read of an account from before pools seeds every pool from its old `rating`. `Leaderboard` keeps the top players per pool under `<pool>:<account>` and moves old `p:` entries into every pool on first use. `RatedCard`, `FriendCard`, `Community`, `Profile`, `PoolTabs` and `ResultModal` are the client views.

## Saved games
Only computer and pass and play games are written to `knightfall:active`. Analysis and puzzles never change it.

## Sign-in
`server/auth.js` handles `/auth/*`. `src/online/account.js` and `AccountBar.jsx` are the client. A signed-in player sends the session with `join`; guests send none.
