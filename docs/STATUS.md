# Status

_Last reviewed: 2026-12-27._

## Verified

- `npm run lint` clean.
- `npm test`: all tests pass (39 files, 295 tests, about 7 minutes).
- `npm run build` succeeds.
- Owner confirmed online play and matchmaking (up to M9) work.

## Not verified

- The new profile dashboard, M10, M11 and the 2026-12-23 audit fixes have not been checked in a real browser.
- The changes in `server/` need a redeploy and were not run on `wrangler dev`.
- The service worker fix is covered by the existing tests only.
- Rating pools (D-020) are unit tested with fake storage only: not run on `wrangler dev`, not deployed, not checked in a browser.

## Known issues

1. Many puzzles have no tactic tag. No puzzle is tagged skewer.
2. Master scores only 57% against Strong (20 games), too few to separate them.
3. The portfolio frames the live app, so a broken deploy here breaks its chess page too.
4. M12 (premoves, history, win claim) has not been tried with two real devices.

## Next up (proposed)

Deploy (`docs/WORKFLOW.md`), run the manual check in *Open items* of `ROADMAP.md`, then confirm the browser tests pass in CI to close M16.

## Session log

| Date | What happened |
|---|---|
| 2026-12-22 | Added AI handoff documentation. No code changed. |
| 2026-12-22 | M1 puzzles: 29 mate puzzles, theme tags and filter. |
| 2026-12-22 | M2: endgame evaluation terms (50.4% over 226 games from openings, 54.2% over 330 from endgames) and a new level benchmark. |
| 2026-12-22 | M3: the portfolio now frames the live app (change made in the portfolio repo). |
| 2026-12-22 | M1: material puzzle levels verified against the current engine; fixed depth grading in `mine-puzzles.js`. |
| 2026-12-22 | M1: 21 two-move material puzzles (100 in total) and `mine-puzzles.js --lines`. |
| 2026-12-22 | M4: daily puzzle. |
| 2026-12-22 | M5: online play by invite link, tested locally. |
| 2026-12-22 | M6: server clocks. Roadmap extended to M10. |
| 2026-12-22 | M7: sign-in code, tested with dummy keys. |
| 2026-12-22 | Sidebar layout with Sign up and Log in. Google sign-in: account chooser, failure message, clean handling of provider errors. M7 checked with `wrangler dev` and dummy keys; real Google sign-in still untested. |
| 2026-12-23 | UI refresh (banner, hover, scrollbar, sign-in logos, shared time control picker). Not checked in a real browser. M8 (Elo) not started. |
| 2026-12-23 | M8: Elo and first-move abort, unit tested with fake storage. Not run on wrangler. No rated games until M9. |
| 2026-12-23 | M9: matchmaking queue, tested with fake sockets and storage. Not run on wrangler. |
| 2026-12-23 | Matchmaking moved to the home screen. Two dummy accounts were paired on local `wrangler dev`. |
| 2026-12-23 | M9 done: owner confirmed online play works. Fixed the freeze when a player disconnects. |
| 2026-12-23 | M10 built and run against local `wrangler dev`. Not yet deployed or checked in a browser. |
| 2026-12-23 | Result window, online side panel, stats redesign. Not checked in a real browser. |
| 2026-12-23 | Icon and polish pass. Not checked in a real browser. |
| 2026-12-23 | Profiles and pictures. Unit tested; real sign-in pictures and uploads not tried in a browser. |
| 2026-12-23 | Code audit: fixed saved-game loss, rematch from custom positions, forced-move analysis, service worker caching, server retry handling and more. Docs and roadmap brought up to date. |
| 2026-12-25 | Replaced puzzle p033 with p101 and added a test that every one-move material puzzle has a clearly best move. |
| 2026-12-27 | Rating pools (D-020): Bullet, Blitz and Rapid ratings, K 48 for the first 15 games in a pool, migration from the single rating, per-pool leaderboard and profile tabs. Unit tested and pushed to main; server and site not redeployed. |
