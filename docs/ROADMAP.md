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

## M4: Features (proposed)
- [x] Daily puzzle. **Done when:** one puzzle per date, marked once solved, no server.
- [ ] Practise your mistakes: replay a blunder from game review and find the better move. **Done when:** it works from a finished review on a phone.
- [ ] Daily puzzle streak (days in a row). **Done when:** it survives a reload and resets after a missed day.

## Later
Endgame tablebases, online play over WebSockets (needs a server and a decision).
