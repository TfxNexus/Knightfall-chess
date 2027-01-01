# Decision log

Add an entry for every meaningful choice. Don't delete entries; mark them *Superseded by D-xxx*.

D-001 onward were **reconstructed from the code and README** on 2026-12-22. The choices are real, but the stated reasons may be inferred. Owner: correct anything wrong.

## D-001: Engine written from scratch
- **Decision:** No chess libraries.
- **Consequences:** Correctness is proven by perft and tests.

## D-002: 0x88 board
- **Decision:** Simple and fast enough in JavaScript.
- **Consequences:** A bitboard rewrite would need a new decision.

## D-003: Search in a Web Worker
- **Decision:** With a main-thread fallback.
- **Consequences:** One shared request handler.

## D-004: Only React at runtime
- **Decision:** Everything else is a dev dependency.
- **Consequences:** Ask before adding packages.

## D-005: Hand-written service worker
- **Decision:** File list injected at build.
- **Consequences:** Keep placeholders intact.

## D-006: Original puzzles
- **Decision:** Mined from self-play, not a database.
- **Consequences:** Mix leans easy and has no themes.

## D-007: Share by URL hash
- **Decision:** No server.
- **Consequences:** Old links should stay valid.

## D-008: Harder puzzles are proven mates
- **Decision:** New medium and hard puzzles are mate in 2 and 3, proven by trying every move and reply.
- **Reason:** The current engine solves the older medium and hard material puzzles at depth 2, so depth no longer separates levels.

## D-009: Theme tags are generated and stored
- **Decision:** `scripts/tag-puzzles.js` writes tags into `data.js`; a test checks they match. A tactic is tagged only when the engine's continuation profits from it.
- **Consequences:** Re-run the script after changing puzzles (or the search or evaluation, if the test fails). Supersedes the "no themes" consequence of D-006.

## D-010: Evaluation changes are checked by an old-against-new match
- **Decision:** `scripts/eval-match.js` plays both versions at equal time per move, from openings and from endgames.
- **Consequences:** A few hundred games only rule out large regressions and cannot confirm small gains.

## D-011: The portfolio frames the live app
- **Decision:** `/chess` on the portfolio is an iframe of https://knightfall-chess-eight.vercel.app. No copy, sync or package.
- **Reason:** Least upkeep, and each deploy here reaches the portfolio with no change there.
- **Consequences:** Don't send `X-Frame-Options` or a `frame-ancestors` rule that excludes https://tfxnexus.vercel.app. If the URL changes, update the portfolio.

## D-012: Puzzle depth is measured with a fresh searcher
- **Decision:** `neededDepth` in `scripts/mine-puzzles.js` uses a new searcher for each depth, and a test checks the stored material levels against it.
- **Reason:** A transposition table warmed by a depth 5 search let depth 2 return the answer, so every material puzzle looked easy. Measured cleanly, the stored levels are correct.
- **Consequences:** Supersedes the reason given in D-008. A search or evaluation change may fail the test; re-grade and keep the list ordered by level.

## D-013: Two-move material puzzles
- **Decision:** `buildLinePuzzle` keeps a line only if both player moves lead every other move by 120 centipawns at depth 5, at least two pawns of material are gained, the gain is not there after the first move, and the second move is not a plain recapture. Level is 2, or 3 if the first move needs depth 4 or more.
- **Reason:** Medium and hard were mostly mates.
- **Consequences:** Only the engine's best reply is stored. The test re-proves every line, which makes the test run noticeably slower.
## D-014: Daily puzzle is picked from the date
- **Decision:** `(day number * 37) % puzzle count`, using the player's local date.
- **Reason:** No server (project pillar).
- **Consequences:** Adding or removing puzzles changes which puzzle a date gets.

## D-015: Online play through a Cloudflare Durable Object
- **Decision:** One Durable Object per room, using the WebSocket hibernation API and the shared engine to check moves. Wrangler is run with `npx`, not added to `package.json`.
- **Reason:** Has a free plan, adds no app dependencies, and the server can reuse `src/engine/`.
- **Consequences:** The owner deploys it separately. No accounts: a random token in the browser holds the seat, and anyone with the link can take a free seat. Rooms are deleted 7 days after the last activity.

## D-016: Accounts for rated play, guests for invite links
- **Decision:** (owner) Matchmaking and Elo need sign-in. Invite link games need no account.
- **Consequences:** The sign-in provider is still to be chosen. Planned order: clocks, accounts, Elo, matchmaking, extras.

## D-017: The server owns the clocks
- **Decision:** Time is kept in the room, with a Durable Object alarm for flag falls. White's first move is free.
- **Consequences:** The server must be redeployed with the site. Rooms created before this stay untimed.

## D-018: Own OAuth sign-in on the Worker
- **Decision:** GitHub and Google code flow, a 30 day signed token in localStorage, and one `User` Durable Object per player for the display name.
- **Reason:** No new dependencies or paid service. A token is used because the site and server are on different domains.
- **Consequences:** Sign out only forgets the token on that device. Changing `SESSION_SECRET` signs everyone out. GitHub and Google logins are separate players.

## D-019: Only played games own the saved game
- **Decision:** Only computer and pass and play games save or remove `knightfall:active`. Loading something to analyse keeps it, and the start screen offers to resume.
- **Reason:** Looking at a PGN or a puzzle could silently delete a game in progress.

## D-020: A rating per speed, with a new-player period
- **Decision:** (owner asked for it) Separate Elo ratings for Bullet, Blitz and Rapid. K is 48 for a player's first 15 rated games in a pool, then 32, and each player's change uses their own K. A rating under 15 games is shown with a question mark.
- **Reason:** One shared rating mixed very different strengths, and new players took too long to reach their level.
- **Consequences:** Games between a new and an established player are not zero-sum. Accounts and the leaderboard from before this are migrated on first read: every pool starts from the old rating and game count. The old `rating` key is kept but no longer used. The server must be redeployed with the site.

## D-021: The app has its own look, called Dusk
- **Decision:** (owner asked for it) The name is taken literally: nightfall. Petrol and apricot tokens, a top bar, the board on the right, a serif for headings, clocks and moves, and a home picture drawn from our own pieces (`Skyline.jsx`). Only system fonts are used.
- **Reason:** The green board, warm grey panels, 3D green buttons and icon sidebar read as a copy of chess.com, which the project scope rules out.
- **Consequences:** Colours are tokens at the top of `chess.css`; themes replace tokens and nothing else. Apricot marks the one next action, green and rose mean win and loss only. `LOOK` in `appearance.js` moves devices with the old default board to Dusk once.

## D-022: The level benchmark gives each side its own search memory
- **Decision:** `levels-match.js` uses one searcher per side. Results from before 2027-01-01 were thrown away and measured again, 200 games for each pair of neighbours.
- **Reason:** Both sides shared one transposition table, so the weaker side reused the stronger side's deeper analysis, which never happens in the app. In a test at 5% of real time, Master scored 44% against Strong with a shared table and 88% with separate ones. The levels were not changed for this; D-023 tunes them.
- **Consequences:** Start a new `--out` file after changing `LEVELS` or the engine: results at the same time scale are added together. Keep `--jobs` below the number of processor cores.

## D-023: Even steps between the levels, with Beginner and Master fixed
- **Decision:** (owner asked to fix the jump) Casual blunders less (5% instead of 8%), Club is slightly less exact (1% random moves) and Strong searches 4 half-moves instead of 5. Beginner and Master are unchanged. Hints use their own preset (`HINT_LEVEL`), equal to the old Strong.
- **Reason:** Casual lost all 200 games against Club. Tuning only Casual and Club moved the wall to Club against Strong, because Beginner to Master spans more strength than four small steps can cover.
- **Consequences:** Each step is still big, 94% to 99%. Smaller steps need a harder Beginner or a sixth level. Changing `LEVELS` means measuring again; only the pairings with a changed level need new games.
