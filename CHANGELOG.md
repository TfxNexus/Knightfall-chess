# Changelog

History before these docs were added is in `git log`.

## 2026-12-23 (profiles)

- Profile pictures from Google or GitHub, changeable, and a public profile for each signed-in player. Needs the server redeployed and players to sign in again.

## 2026-12-23 (icons and polish)

- Icons on headings and buttons across the app, section cards in Games and Settings, a medal on the result window.

## 2026-12-23 (result window and stats)

- Online games show a result window with rematch, rating change, game review and analysis.
- Draw, resign and leave moved beside the board. Redesigned stats, leaderboard and game history.

## 2026-12-23 (online extras)

- Leaderboard and online game history in the Stats tab, draw offers and rematch. Needs the server redeployed.
- Play a friend waits on the home screen until the friend joins.
- Fixed the selected time control highlight and the Find opponent button text.

## 2026-12-23 (disconnect fix)

- A closed browser no longer freezes the game: the other player can keep moving or resign. Redeploy the server.

## 2026-12-23 (matchmaking)

- Matchmaking and its sign-in buttons sit on the home screen, not a separate page.

- Signed-in players can find a rated game. The accepted rating gap starts at 100 and grows by 10 per second. Needs the server redeployed.

## 2026-12-23 (Elo ratings)

- The server rates games marked as rated (Elo, start 1200, K 32). Invite link games stay unrated.
- A game is aborted if a side does not make its first move within 60 seconds. Needs the server redeployed.

## 2026-12-23 (UI refresh)

- New home banner, button hover and press feedback, custom scrollbar, piece icons on difficulty levels.
- GitHub and Google logos on the sign-in buttons; Log in now highlights on hover.
- Online play uses the same time control picker as Play the computer.

## 2026-12-22 (sidebar and sign-in)

- Navigation moved to a sidebar (bottom bar on phones) with Sign up and Log in.
- The start screen has shortcuts to online play and puzzles.
- Failed sign-ins now show a message, and Google asks which account to use.

## Unreleased

### Fixed
- The two-move puzzle proof no longer depends on how fast the machine is.
- `scripts/mine-puzzles.js` no longer under-grades puzzles (and no longer rejects mates as trivial) because of a warm transposition table. Stored levels were already correct.

### Changed
- Evaluation: passed pawns scale with game phase and king distance, rooks on the seventh, and driving a bare king to the edge.
- Level benchmark re-run with 20 to 24 games per pairing.

### Added
- Optional sign-in with GitHub or Google and a display name. Needs OAuth keys on the server.
- Online clocks kept by the server, with a time control picker and flag falls. Needs the server redeployed.
- Online play by invite link, with a Cloudflare relay in `server/` that checks moves (not yet deployed).
- Daily puzzle button in the Puzzles tab.
- 21 two-move "win material" puzzles (100 in total) and `scripts/mine-puzzles.js --lines`.
- `scripts/eval-match.js` to compare the engine with an older copy.
- AI handoff documentation (`AGENTS.md`, `docs/`).
- 29 puzzles: 15 mate in 2 and 14 mate in 3 (79 in total).
- Puzzle theme filter; themes are shown once a puzzle is finished.
- `scripts/mine-puzzles.js --mates` and `scripts/tag-puzzles.js`.
