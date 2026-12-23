# Roadmap (proposed)

Based on the README's limits and a review on 2026-12-22. The owner sets the order.

## M1: Puzzles
- [x] Add more medium and hard puzzles. **Done when:** they pass the solver test.
- [x] Theme tags (fork, pin and so on) with a filter.
- [x] Re-grade the "win material" puzzles. **Done when:** levels reflect the current engine.
- [x] Multi-move material tactics, so medium and hard are not only mates.
- [ ] Replace or re-check p033, which no longer passes the miner's "clearly best move" margin. **Done when:** every material puzzle passes `buildPuzzle`.

## M2: Strength and confidence
- [x] Re-run the level benchmark with more games and update the README table.
- [x] Improve evaluation. **Done when:** perft passes and a benchmark shows no regression.

- [ ] Widen the gap between Strong and Master. **Done when:** a larger run shows Master clearly ahead.

## M3: One source of truth
- [x] Decide how the portfolio gets this app: it frames the live site (D-011).

## M4: Daily puzzle
- [x] One puzzle per local date from the Puzzles tab, marked once solved, no server.

## M5: Online multiplayer
- [x] Relay server that keeps each room and rejects illegal moves (`server/`).
- [x] Invite link, two seats, live moves, resign, reconnect after a reload or dropped connection.
- [ ] Deploy the server and set `VITE_ONLINE_URL` (owner, steps in `WORKFLOW.md`). **Done when:** two devices finish a game on the live site.

Invite links always work without an account and are never rated.

## M6: Server clocks
- [x] The server keeps the time, the host picks the time control, and a flag fall ends the game, also when a player has left.

## M7: Sign-in accounts
- [ ] Sign in (Google or GitHub) with a display name. Code is written; waiting for the owner's OAuth keys (`WORKFLOW.md`). **Done when:** a player stays signed in across devices and can sign out.
- [x] Keep invite link play open to guests. **Done when:** two signed-out browsers can finish a link game.

## M8: Elo ratings
- [ ] (Code done, needs a live test) The server records results and updates both ratings for rated games between signed-in players. **Done when:** players cannot change their own rating.
- [x] Abort a game where a side never moves, without a rating change.

## M9: Matchmaking
- [ ] (Code done, needs a two-account test on the deployed server) Queue for signed-in players that pairs similar ratings and widens the range with waiting time. **Done when:** two accounts are paired without a link.

## M10: Online extras
- [ ] Leaderboard.
- [ ] Online game history.
- [ ] Rematch and draw offers. **Done when:** both players must agree.

Known limit: the server blocks illegal moves but cannot reliably detect a player using a chess engine.

## Later
Endgame tablebases.
