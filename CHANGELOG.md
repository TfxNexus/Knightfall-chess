# Changelog

History before these docs were added is in `git log`.

## Unreleased

### Changed
- Evaluation: passed pawns scale with game phase and king distance, rooks on the seventh, and driving a bare king to the edge.
- Level benchmark re-run with 20 to 24 games per pairing.

### Added
- `scripts/eval-match.js` to compare the engine with an older copy.
- AI handoff documentation (`AGENTS.md`, `docs/`).
- 29 puzzles: 15 mate in 2 and 14 mate in 3 (79 in total).
- Puzzle theme filter; themes are shown once a puzzle is finished.
- `scripts/mine-puzzles.js --mates` and `scripts/tag-puzzles.js`.
