# Status

_Last reviewed: 2027-01-01._

## Verified

- `npm run lint`, `npm test` (42 files) and `npm run build` pass, and so do the four browser tests.
- The Dusk redesign (M17) was checked in Chromium at 1440, 1024, 768, 390 and 320px, dark and light: every page, a computer game, a review, the board editor, Puzzle Rush, the tour, the dialogs and an online game.
- Two browser pages played a guest game through a local `wrangler dev`: moves, clocks, resignation and the result window.
- The rating pool upgrade (D-020) was rehearsed on `wrangler dev`: a rated game on the old server, then the new server on the same data. Ratings carried into every pool and a blitz game moved only Blitz.
- Owner confirmed online play and matchmaking (up to M9) work.
- The Engine room (M18, first half) in Chromium against Master, desktop dark and phone light.
- The page that explains the evaluation (`#engine`) in Chromium at 1440, 1024, 390 and 320px. The split evaluation makes searches about 1.5% slower (one run) and searches the same positions.
- All ten level pairings measured again (200 games for neighbours, 30% time). The steps are 99%, 96%, 94% and 96%.

## Not verified

- Signing in with a real Google or GitHub account in the new look. The account bar, profile and leaderboard were checked with local test players only.
- Safari, Firefox and a real phone. All checks above used Chromium.
- Premoves, claiming a win and real sign-in pictures with two real devices.

## Known issues

1. Many puzzles have no tactic tag. No puzzle is tagged skewer.
2. Every step between levels is big: the higher level scores 94% to 99%. Smaller steps need a sixth level or a harder Beginner (D-023).
3. The portfolio frames the live app, so a broken deploy here breaks its chess page too.
4. On the leaderboard, players carried over from the single rating show no question mark until their next rated game.

## Next up

The *Now* list in `ROADMAP.md`, then the rest of M20.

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
| 2027-01-01 | M17 Dusk redesign (D-021), new icon and share image, jsdom upgrade. Rating pool upgrade rehearsed locally. Roadmap rewritten as M18 to M21. Game server deployed with the rating pools. |
| 2027-01-01 | M18, first half: the Engine room shows the computer's search live. |
| 2027-01-01 | M18 finished: a page that splits the engine's score into its parts. |
| 2027-01-01 | M19: fixed the level benchmark (D-022) and measured every pairing again. |
| 2027-01-01 | M20, first item: back up and restore as one file. |
| 2027-01-01 | M19 finished: Casual, Club and Strong tuned for more even steps (D-023), hints got their own preset. |
