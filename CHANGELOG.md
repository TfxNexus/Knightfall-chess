# Changelog

History before these docs were added is in `git log`.

## 2027-01-01 (Even levels)

- The step from Casual to Club is no longer a wall. Casual blunders less, and Club and Strong are slightly easier. Beginner and Master did not change.
- Hints are as strong as before; they no longer depend on the Strong level.

## 2027-01-01 (Backup)

- Settings has *Save backup* and *Restore backup* for finished games, stats, puzzle progress and settings. Sign-in and the game in progress are not included.
- A damaged or foreign file is refused, and if the browser runs out of room everything is put back.

## 2027-01-01 (Level benchmark)

- Fixed the benchmark that compares the computer levels: both sides shared one search memory, which made Strong look almost as good as Master. Master really scores 88% against Strong over 200 games.
- `npm run bench:levels` can play several games at once (`--jobs`) and shows a margin of error.
- The levels themselves did not change.

## 2027-01-01 (How the engine scores)

- New page that splits the engine's score into material, placement, activity, king safety, pawns, rooks, bishop pair and chasing the king. Move any piece and the score updates, with a note on what your change did. Six examples to try.
- It also shows how few positions the engine looks at compared with every possible line.
- Open it from the home page or from the Engine room during a game, where it starts with your position.
- The board editor now shows coordinates.

## 2027-01-01 (Engine room)

- New *Engine room* in games against the computer: open it to watch the depth, positions searched, score and expected line change while it thinks. It is closed at first and remembers your choice.

## 2027-01-01 (Dusk redesign)

- New look (D-021): petrol night and apricot last light, a skyline made of our own pieces, and moves set like a printed game score. A matching light theme.
- A top bar replaces the sidebar on computers. On phones the pages stay at the bottom and the sign-in buttons moved to the top, which frees a row.
- *Start game* is now visible without scrolling. Online play and puzzles follow below it. Phones no longer show an empty board above the setup.
- New default board, Dusk. Devices still on the old default green move to it once; green can be picked again in Settings.
- Puzzle Rush and the trainers now fit the board to the screen.
- New app icon, share image and README screenshot.
- Upgraded jsdom (tests only) to clear two high severity `npm audit` alerts.

## 2026-12-27 (rating pools)

- Separate ratings for Bullet, Blitz and Rapid. Matchmaking, the leaderboard, the profile page and the result window use the rating for the game's speed.
- New players move faster: K is 48 for the first 15 rated games in a pool, then 32. A provisional rating shows a question mark.
- Existing accounts keep their rating: every pool starts from it the first time the account is read.

## 2026-12-25 (puzzle fix)

- Replaced puzzle p033, whose answer was no longer clearly best, with p101 (a pin).

## 2026-12-24 (M16 sharing and polish)

- Download any saved game as an animated SVG replay.
- A short, skippable tour on the first visit.
- Browser tests with Playwright (`npm run test:e2e`), added to CI.

## 2026-12-24 (M15 look and feel)

- Light app theme, capture and checkmate effects, and a Geometric piece set.

## 2026-12-24 (M14 training)

- New Train page: Puzzle Rush, retry your mistakes from reviewed games, and an opening trainer from either side.

## 2026-12-24 (M13 player progress)

- Stats shows your accuracy across reviewed games against the computer and online.
- An engine review now stores its accuracy with the saved game.

## 2026-12-24 (M12 online polish)

- Step back through an online game while it is live.
- Premoves online. Escape cancels.
- Claim the win when your opponent has been gone for 30 seconds. The server decides.
- Fixed: resigned and drawn online games were not saved to Games.

Needs the server redeployed.

## 2026-12-24 (pages and replay)

- Each page has its own address and survives a reload, including a watched game.
- Saved games can be watched with autoplay or reviewed by the engine, with the evaluation bar on. Finished online games are saved too.
- Changing your name opens a dialog with a large field and preview.
- Games is a full page with finished games first. Up to 200 games are kept.

## 2026-12-24 (visuals and spacing)

- Board thumbnails on finished games.
- Full-width Stats page with achievements and favourite openings.
- Confetti on a win, off when reduced motion is preferred.
- More consistent spacing across panels and cards.

## 2026-12-23 (profile dashboard)

- Full-width profile page with a rank badge, stat tiles, rating graph, results ring, recent form, results by colour, how games end, rivals, achievements and game replay.
- Your own page also shows computer and puzzle stats from this device, also when signed out.
- Profiles now use up to the last 50 games. Needs the server redeployed; colour and ending are recorded for new games only.

## 2026-12-23 (code audit)

### Fixed
- Loading a PGN, a FEN or a puzzle no longer deletes the game in progress. A *Resume your saved game* button brings it back.
- Finishing a game on the analysis board no longer clears the saved game.
- Clocks are saved when the page closes, and a takeback no longer refunds thinking time.
- Rematch keeps a custom starting position.
- A draw offer answered late can no longer end a different game.
- A pending puzzle reply is cancelled when the board changes.
- Arrow keys used by a focused control no longer also step through the game.
- PGN import handles nested variations.
- Analysis and review search forced moves, so their scores are no longer the static value.
- The service worker only caches the app page as the offline shell, and copies responses before they are read.
- Server: a failed result save retries without resetting the room; a failed pairing closes both sockets; a malformed profile update is rejected.
- Saved game lists that are not valid are ignored.

### Changed
- Online games have sounds, captured pieces, typed moves, move announcements and follow the board settings.
- Clear all saved games asks first. Pass and play results show the score instead of W or L.
- The display name form saves on Enter and can be cancelled.
- Removed the unused `src/online/Queue.jsx`.

Needs the server redeployed.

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

## 2026-12-22 (puzzles, engine and online)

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
