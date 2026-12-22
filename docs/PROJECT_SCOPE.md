# Project scope: Knightfall

## Vision
A polished chess.com style app that runs entirely in the browser and shows engine work written from scratch. Also a portfolio piece.

## Design pillars
1. **Correct rules first**, proven by perft.
2. **From scratch**: engine, art and sound.
3. **Never freeze the UI**: search runs in a worker.
4. **Accessible**: keyboard entry, live announcements, high contrast.
5. **Offline and private**: no server, data stays on the device.

## In scope (already built)
Computer play (5 levels) and pass and play, full rules, clocks, move list and history, eval bar, opening names, hints, premoves, game review, puzzles, board editor, analysis with FEN/PGN, share links, stats, themes and piece sets, PWA.

## Non-goals for now
Accounts, payments, copying any chess site's assets or branding.

## Larger ideas (need a decision first)
Online multiplayer (needs a server), endgame tablebases.

## Success criteria
No illegal moves, CI green, works offline after one visit, playable by keyboard alone.
