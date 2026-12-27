# Roadmap

Last updated 2026-12-27. M1 to M11 are built. What is left of them is listed under *Open items*. M12 onwards is proposed: the owner sets the order.

## Done

| Milestone | What shipped |
|---|---|
| M1 Puzzles | 100 original puzzles, theme tags and filter, re-graded levels, two-move material tactics |
| M2 Strength | Better evaluation, level benchmark re-run |
| M3 One source of truth | The portfolio frames the live app (D-011) |
| M4 Daily puzzle | One puzzle per local date, no server |
| M5 Online multiplayer | Relay server, invite links, reconnect. Owner confirmed online play works |
| M6 Server clocks | Server keeps time, host picks the time control, flag falls |
| M7 Accounts | Google and GitHub sign-in with a display name; guests can still play by link |
| M8 Elo | Server-side ratings, first-move abort. Since 2026-12-27: a rating per speed and a new-player period (D-020) |
| M9 Matchmaking | Rating-based queue. Owner confirmed pairing works |
| M10 Online extras | Leaderboard, online history, draw offers, rematch, result window |
| M11 Profiles | Profile pictures and public player pages |

Known limit: the server blocks illegal moves but cannot reliably detect a player using a chess engine.

## Open items

- [ ] Redeploy the server and site, then check M10, M11 and the 2026-12-23 fixes in a real browser. **Done when:** two devices play a rated game, rematch, and see it in history.
- [x] Replace or re-check puzzle p033, which no longer passes the miner's "clearly best move" margin. **Done when:** every material puzzle passes `buildPuzzle`.
- [ ] Deploy the rating pools (D-020), then check in a real browser that an old account keeps its rating in every pool, a new account shows a provisional mark, and a blitz game changes only the Blitz rating. **Done when:** all three are seen on the live site.
- [ ] Widen the gap between Strong and Master. **Done when:** a larger benchmark shows Master clearly ahead.

## Proposed

### M12: Online polish
- [x] Move, capture and check sounds, captured pieces, typed moves and move announcements online.
- [x] Right-click arrows and last-move history stepping during and after online games. **Done when:** a player can step back without losing their place in the live game.
- [x] Premoves online. **Done when:** a queued move is sent the moment the turn arrives, if still legal.
- [x] "Opponent disconnected" countdown that lets the other player claim the win. **Done when:** the server, not the client, decides the claim.

### M13: Player progress
- [x] Rating graph on the profile page, drawn as inline SVG. **Done when:** it matches the deltas in recent games.
- [x] Accuracy trend and most-played openings from saved games. **Done when:** shown in the Stats tab with no server.
- [x] Online achievements on the profile page.
- [x] Device achievements (10 puzzle streak, beat Master). **Done when:** they survive a reload and are validated on load.

### M14: Training
- [x] Puzzle Rush: solve as many as you can in 3 minutes. **Done when:** best score is kept on this device.
- [x] Retry my mistakes: turn blunders from a game review into puzzles. **Done when:** the position and best move can be replayed.
- [x] Opening trainer built on the ECO table. **Done when:** a chosen line can be drilled from either side.

### M15: Look and feel
- [x] Light app theme alongside the dark one. **Done when:** all tabs stay readable.
- [x] Capture and checkmate animations with a setting to turn them off. **Done when:** `prefers-reduced-motion` disables them.
- [x] A third original piece set.

### M16: Sharing and polish
- [x] Download a game as an animated replay. **Done when:** the file plays outside the app.
- [x] First-visit tour of the pages. **Done when:** it can be skipped and never returns.
- [ ] Browser end-to-end tests (written and passing locally, not yet seen in CI) for routing, replay and training. **Done when:** they run in CI.

## Later
Endgame tablebases. Spectating. Chess960.
