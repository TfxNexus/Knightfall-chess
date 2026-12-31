# Project scope: Knightfall

## Vision
A polished chess app with its own identity (dusk, D-021) that runs entirely in the browser and shows engine work written from scratch. Also a portfolio piece.

## Design pillars
1. **Correct rules first**, proven by perft.
2. **From scratch**: engine, art and sound.
3. **Never freeze the UI**: search runs in a worker.
4. **Accessible**: keyboard entry, live announcements, high contrast.
5. **Offline and private**: single player needs no server and data stays on the device. Online games go through our relay (D-015). Signing in is optional and stores only the provider's user ID and a display name (D-018).

## In scope (already built)
Computer play (5 levels) and pass and play, full rules, clocks, move list and history, eval bar, opening names, hints, premoves, game review, puzzles, board editor, analysis with FEN/PGN, share links, stats, themes and piece sets, PWA, online play with accounts and ratings.

## Non-goals for now
Payments, copying any chess site's assets or branding.

## Larger ideas (need a decision first)
See *Later* in `ROADMAP.md`.

Online play, accounts, ratings, matchmaking and profiles are built (M5 to M11, D-015 to D-018).

## Success criteria
No illegal moves, CI green, works offline after one visit, playable by keyboard alone.
