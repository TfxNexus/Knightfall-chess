# Status

_Last reviewed: 2026-12-22 (state of the default branch on that day)._

## Verified

- `npm run lint` clean.
- `npm test`: 25 files, 245 tests passed.
- `npm run build` succeeds.
- No manual browser testing was done (the theme dropdown is only tested in jsdom).

## Known issues

1. README's *Ideas for next steps* still lists an opening book and blunder annotations, which already exist.
2. The current engine grades the older medium and hard "win material" puzzles as easy. Their levels were left unchanged.
3. Many puzzles have no tactic tag (only Checkmate or Win material). No puzzle is tagged skewer or discovered attack.
4. Master scores only 57% against Strong (20 games), too few to separate them. Other pairings are 24 games at a tenth of real time.
5. The portfolio frames the live app, so a broken deploy here breaks its chess page too.

## Next up (proposed, owner to confirm)

Manual browser check of the puzzle theme filter and a few games against each level, then the open items in `ROADMAP.md`.

## Session log

| Date | What happened |
|---|---|
| 2026-12-22 | Added AI handoff documentation. No code changed. |
| 2026-12-22 | M1 puzzles: 29 mate puzzles, theme tags and filter. |
| 2026-12-22 | M2: endgame evaluation terms (50.4% over 226 games from openings, 54.2% over 330 from endgames) and a new level benchmark. |
| 2026-12-22 | M3: the portfolio now frames the live app (change made in the portfolio repo). |
