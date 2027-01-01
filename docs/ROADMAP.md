# Roadmap

Last updated 2027-01-01. M1 to M17 are built. The order below is a recommendation: finish *Now* first, then take milestones from the top. The owner can reorder them.

Each milestone should pass one question: does it make the app more correct, more useful to a returning player, or a better show of the from-scratch engine? More themes and piece sets do not, so they are not planned.

## Now: confirm what is live

- [x] Deploy the game server with the rating pools (D-020). Deployed 2027-01-01.
- [ ] **Owner:** play one rated game between two devices with two accounts: moves, premove, step back, rematch. **Done when:** both players see it in their history and only that speed's rating moved.
- [ ] **Owner:** open your profile. **Done when:** your old rating shows in Bullet, Blitz and Rapid.
- [ ] Show the provisional mark on the leaderboard for players carried over from the single rating. Today it appears only after their next rated game.

## Next

### M18: Engine room (what makes this app different)
No big chess site shows its engine being built. This one can.
- [x] While the computer thinks, show depth, positions searched and the line it expects (*Engine room* in the move panel, closed by default). Fixed-depth searches took 3,611 ms watched and 3,618 ms unwatched.
- [x] A page that explains the engine with live examples (`#engine`): legal moves, pruning, and the evaluation split into its parts as you change the position.

### M19: A fairer ladder
- [x] Widen the gap between Strong and Master. It was already wide: the 57% came from a flaw in the benchmark (D-022). Master scores 88% over 200 games.
- [x] Re-run `npm run bench:levels` for every neighbouring pair, 200 games each, with the margin of error in the README.
- [x] Soften the step from Casual to Club (D-023). Casual now scores in about one game in twenty instead of never. The first target, 75% to 95% for every step, is not possible with five levels unless Beginner gets harder; the steps are 99%, 96%, 94% and 96%.

### M20: Keep players coming back
- [x] Back up and restore games, stats, puzzle progress and settings as one file (Settings, *Backup*). A browser test moves a file between two browsers, and damaged files are refused.
- [ ] Grow to 300 puzzles, including skewers. Puzzle Rush runs through the same 100. **Done when:** every puzzle passes the existing proof tests.
- [ ] Bring back missed puzzles after 1, 3 and 7 days. **Done when:** a missed puzzle returns on the right day and leaves after three clean solves.
- [ ] Daily puzzle streak on the home page.

### M21: Safe to keep changing
- [ ] Split CI: the puzzle proofs in their own job beside the rest. **Done when:** a normal push gets its answer in under 3 minutes.
- [ ] A browser test that plays an online game between two pages against a local `wrangler dev`. **Done when:** it runs in CI.
- [ ] Split `useChessApp.js` (over 800 lines) into game, clock, puzzle and storage hooks. **Done when:** no file is over 400 lines and no test changed.
- [ ] Upgrade ESLint 10, Vitest 5 and jest-dom 8, one at a time.
- [ ] Limit how often one address can open rooms or join the queue. **Done when:** a flood is refused and normal play is not.

## Later (each needs a decision first)
- Spectating a live game by link. Mostly server work; the room already broadcasts its state.
- Chess960. Touches castling, FEN and the hash, so perft must cover it first.
- Endgame tablebases, small ones only (up to 4 pieces), to stay offline.

## Known limits
The server blocks illegal moves but cannot reliably detect a player using a chess engine.

## Done

| Milestone | What shipped |
|---|---|
| M1 Puzzles | 100 original puzzles, theme tags and filter, re-graded levels, two-move material tactics |
| M2 Strength | Better evaluation, level benchmark re-run |
| M3 One source of truth | The portfolio frames the live app (D-011) |
| M4 Daily puzzle | One puzzle per local date, no server |
| M5 Online multiplayer | Relay server, invite links, reconnect |
| M6 Server clocks | Server keeps time, host picks the time control, flag falls |
| M7 Accounts | Google and GitHub sign-in with a display name; guests can still play by link |
| M8 Elo | Server-side ratings per speed with a new-player period (D-020), first-move abort |
| M9 Matchmaking | Rating-based queue |
| M10 Online extras | Leaderboard, online history, draw offers, rematch, result window |
| M11 Profiles | Profile pictures and public player pages |
| M12 Online polish | Sounds, typed moves, arrows, history stepping, premoves, claiming a win when the opponent leaves |
| M13 Player progress | Rating graph, accuracy trend, openings, achievements |
| M14 Training | Puzzle Rush, retry my mistakes, opening trainer |
| M15 Look and feel | Light theme, capture and mate effects, Geometric pieces |
| M16 Sharing and polish | Animated replay download, first-visit tour, browser tests running in CI |
| M17 Dusk redesign | Own visual identity, new layout, phone setup, icon and share image (D-021) |
