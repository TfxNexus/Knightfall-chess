# Status

_Last reviewed: 2026-12-22 (state of the default branch on that day)._

## Verified

- `npm run lint` clean.
- `npm test`: 29 files, 262 tests passed (about 6 minutes on one CPU core, mostly the puzzle proofs).
- `npm run build` succeeds.
- Online play was run locally (wrangler dev, two Chromium windows at phone width). It is not deployed.
- The new sidebar layout has not been checked in a real browser.
- No manual browser testing of the puzzles or computer games (the theme dropdown is only tested in jsdom).

## Known issues

1. Online games have no ratings, matchmaking, draw offers or rematch yet.
2. p033's solution is still the engine's choice, but it now leads the second-best move by 107 centipawns, under the miner's margin of 120.
3. Many puzzles have no tactic tag (only Checkmate or Win material). No puzzle is tagged skewer.
4. Master scores only 57% against Strong (20 games), too few to separate them. Other pairings are 24 games at a tenth of real time.
5. The portfolio frames the live app, so a broken deploy here breaks its chess page too.

## Next up (proposed, owner to confirm)

Manual browser check of the puzzle theme filter and a few games against each level, then finish deploying online play (M5), add the OAuth keys and test a real sign-in (M7) and fix p033 (M1 in `ROADMAP.md`).

## Session log

| Date | What happened |
|---|---|
| 2026-12-22 | Added AI handoff documentation. No code changed. |
| 2026-12-22 | M1 puzzles: 29 mate puzzles, theme tags and filter. |
| 2026-12-22 | M2: endgame evaluation terms (50.4% over 226 games from openings, 54.2% over 330 from endgames) and a new level benchmark. |
| 2026-12-22 | M3: the portfolio now frames the live app (change made in the portfolio repo). |
| 2026-12-22 | M1: material puzzle levels verified against the current engine; fixed depth grading in `mine-puzzles.js`. |
| 2026-12-22 | M1: 21 two-move material puzzles (100 in total) and `mine-puzzles.js --lines`. || 2026-12-22 | M4: daily puzzle. |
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
