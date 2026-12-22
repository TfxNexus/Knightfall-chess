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
- [ ] Clocks kept by the server. **Done when:** both screens agree and a flag fall ends the game.
- [ ] Draw offers and rematch. **Done when:** both players must agree.

## Later
Endgame tablebases.
