# AGENTS.md: Start here (humans and AI assistants)

> If you are an AI chatbot or coding assistant: **read this file fully, then follow the read order below before suggesting or writing any code.** These docs let you pick up the project at any point.

## 1. What this project is

**Knightfall** is a browser chess app in React 19 and Vite. The rules engine, AI search, piece art and sounds are written from scratch. The only backend is the optional relay for online games (`server/`). Live: https://knightfall-chess-eight.vercel.app

- Owner: TfxNexus (Johnny Tran), solo developer and IT student. Explain steps clearly.
- Repo: https://github.com/TfxNexus/Knightfall-chess
- Raw link to this file: https://raw.githubusercontent.com/TfxNexus/Knightfall-chess/HEAD/AGENTS.md

## 2. Read order

| # | File | Why |
|---|------|-----|
| 1 | `AGENTS.md` | Rules, gotchas, how to work |
| 2 | `docs/STATUS.md` | What works, known issues, what is next |
| 3 | `docs/ROADMAP.md` | Done milestones, open items and proposed tasks |
| 4 | `docs/ARCHITECTURE.md` | How the code works |
| 5 | `docs/PROJECT_SCOPE.md` | Vision, scope, non-goals |
| 6 | `docs/DECISIONS.md` | Why things are the way they are |
| 7 | `docs/WORKFLOW.md` | Setup, testing, git, deploy |
| 8 | `CHANGELOG.md` | History from the date these docs were added |

If the code and these docs disagree, **the code is the truth**. Tell the owner and fix the docs.

## 3. Environment

- Node 20 or newer (CI uses 22).
- `npm ci`, then `npm run dev` (http://localhost:5173).
- Tests: Vitest with Testing Library and jsdom.

## 4. Hard rules

- **Keep `src/engine/` pure:** plain JavaScript, no React, no DOM, no dependencies.
- **Runtime dependencies are only React and React DOM.**
- **No third-party piece art, sounds or puzzle databases.**
- **`npm run lint`, `npm test` and `npm run build` must pass** before a commit.
- **One task at a time.** Finish, test, commit, then start the next.
- **Make the smallest change** that meets the task. Don't rewrite working code for style.
- **Don't add dependencies** without asking the owner and recording it in `docs/DECISIONS.md`.
- **Never claim something works** unless you ran it. Otherwise say it is untested.
- **Commit only as the owner's GitHub account (TfxNexus).** No AI co-author or "generated with" lines in commits or pull requests.
- **Never commit secrets** (tokens, API keys, `.env` files).

## 5. Gotchas

1. Any change to move generation, make/unmake or hashing must keep `tests/perft.test.js` and the hash tests passing.
2. Searches go through `src/engine/request.js`, used by both the worker and the main-thread fallback. Change behaviour there so both match.
3. `public/sw.js` contains `__SW_VERSION__` and `__PRECACHE_LIST__` placeholders filled by `scripts/pwa.js`. Don't hardcode them.
4. Saved data uses the `knightfall:` prefix through `src/storage.js`. Validate on load; don't call `localStorage` directly for app data.
5. Share links encode games in the URL hash (`src/share.js`). Keep old links readable.
6. Changing `LEVELS` makes `docs/level-strength.json` and the README table outdated. Re-run `npm run bench:levels`.
7. Puzzle changes must still pass the test that solves every puzzle. Run `node scripts/tag-puzzles.js` afterwards to refresh theme tags.
8. The portfolio site frames the live app (D-011). Every deploy from here shows up there, so keep the app working inside an iframe.

## 6. How to work on a task

1. Read `docs/STATUS.md`, then take the task the owner names or the first open item in `docs/ROADMAP.md`.
2. Say the plan in a few sentences and list the files that will change.
3. Give complete contents for new files and clear before/after edits for existing ones, with exact paths.
4. Run the checks in `docs/WORKFLOW.md`, or give the owner the commands and a short manual test list.
5. Suggest a conventional commit message.
6. **Handoff (required):** update `docs/STATUS.md` and `CHANGELOG.md`, plus `ARCHITECTURE.md`, `ROADMAP.md` or `DECISIONS.md` if affected.

## 7. Definition of done

- [ ] `npm run lint`, `npm test`, `npm run build` pass
- [ ] New behaviour has a test
- [ ] Keyboard and screen reader support still work
- [ ] Usable on a phone screen
- [ ] `docs/STATUS.md` and `CHANGELOG.md` updated
- [ ] Committed with a conventional commit message and pushed

## 8. Quick facts

| Thing | Value |
|---|---|
| Levels | 1 Beginner, 2 Casual, 3 Club, 4 Strong, 5 Master |
| Puzzles | 100 |
| Board | 0x88 |
| Storage prefix | `knightfall:` |
| Main state hook | `src/hooks/useChessApp.js` |

## 9. Starter prompt for a new AI chat

```
I'm working on Knightfall: https://github.com/TfxNexus/Knightfall-chess
Read AGENTS.md first (https://raw.githubusercontent.com/TfxNexus/Knightfall-chess/HEAD/AGENTS.md),
then docs/STATUS.md and docs/ROADMAP.md, and follow the rules there.
Then tell me the next task and walk me through it.
If you can't open links, tell me which files to paste.
```
