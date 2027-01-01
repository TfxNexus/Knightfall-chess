# Workflow

## Commands
```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview
npm run bench:levels -- --games 200 --time-scale 0.3 --pairs 3v4,4v5 --jobs 6 --seed 1 --out new-levels.json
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

## Online play
Local, in two terminals:
```bash
npx wrangler@4.171.0 dev -c server/wrangler.jsonc
VITE_ONLINE_URL=ws://localhost:8787 npm run dev
```
Open the app, choose *Play a friend online*, and open the invite link in a private window (two normal tabs share one seat).

Deploy (needs a free Cloudflare account):
1. `npx wrangler@4.171.0 login`
2. `npx wrangler@4.171.0 deploy -c server/wrangler.jsonc`, then copy the `workers.dev` address it prints.
3. In Vercel, Settings, Environment Variables: add `VITE_ONLINE_URL` = `wss://<that address>` (no trailing slash).
4. Redeploy the site. Without the variable the online link stays hidden.

After any change in `server/` or `src/online/room.js`, run the deploy command again, then push the site.

If the site address changes, update `ALLOWED_ORIGINS` in `server/wrangler.jsonc` and deploy the server again. Preview deployments are not in that list.

## Sign-in setup
`<server>` is your `https://....workers.dev` address. Set up GitHub, Google or both.

1. Deploy first: `npx wrangler@4.171.0 deploy -c server/wrangler.jsonc`
2. Make a random secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, then run `npx wrangler@4.171.0 secret put SESSION_SECRET -c server/wrangler.jsonc` and paste it.
3. GitHub: github.com/settings/developers, *New OAuth App*. Homepage: the site address. Callback: `<server>/auth/github/callback`. Generate a client secret, then `secret put GITHUB_CLIENT_ID` and `secret put GITHUB_CLIENT_SECRET`.
4. Google: console.cloud.google.com, create a project, set up the OAuth consent screen, then create an OAuth client ID of type *Web application* with redirect URI `<server>/auth/google/callback`. Then `secret put GOOGLE_CLIENT_ID` and `secret put GOOGLE_CLIENT_SECRET`. While the app is in testing, only listed test users can sign in; publish it for everyone.

Secrets take effect at once and survive later deploys. Never commit them. For local testing put them in `server/.dev.vars` (ignored by git) and use a separate OAuth app with a `http://localhost:8787/...` callback.
