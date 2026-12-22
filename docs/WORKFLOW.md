# Workflow

## Commands
```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview
npm run bench:levels -- --games 8 --time-scale 0.1 --pairs 2v3,3v4 --seed 1 --out docs/level-strength.json
node scripts/mine-puzzles.js --games 80 --seed 1 --seconds 280 --out mined.json
node scripts/mine-puzzles.js --lines --games 200 --seed 201 --seconds 270 --out lines.json
node scripts/mine-puzzles.js --mates --games 500 --seed 101 --seconds 280 --out mates.json
node scripts/tag-puzzles.js
node scripts/eval-match.js --base /path/to/old/engine --pairs 200 --seed 1 --out ab.json
node scripts/eval-match.js --base /path/to/old/engine --start endgame --pairs 300 --seed 5 --out eg.json
```

## CI
`.github/workflows/ci.yml` runs lint, test and build on pushes to `main` and on pull requests.

## Deploy
Hosted on Vercel (see the live link). The Vercel project settings are not stored in this repo; confirm there which branch deploys.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, imperative and under about 72 characters.

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.

Small changes go straight to the default branch. Use a branch and pull request for risky work.
