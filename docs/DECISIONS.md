# Decision log

Add an entry for every meaningful choice. Don't delete entries; mark them *Superseded by D-xxx*.

D-001 onward were **reconstructed from the code and README** on 2026-12-22. The choices are real, but the stated reasons may be inferred. Owner: correct anything wrong.

## D-001: Engine written from scratch
- **Decision:** No chess libraries.
- **Consequences:** Correctness is proven by perft and tests.

## D-002: 0x88 board
- **Decision:** Simple and fast enough in JavaScript.
- **Consequences:** A bitboard rewrite would need a new decision.

## D-003: Search in a Web Worker
- **Decision:** With a main-thread fallback.
- **Consequences:** One shared request handler.

## D-004: Only React at runtime
- **Decision:** Everything else is a dev dependency.
- **Consequences:** Ask before adding packages.

## D-005: Hand-written service worker
- **Decision:** File list injected at build.
- **Consequences:** Keep placeholders intact.

## D-006: Original puzzles
- **Decision:** Mined from self-play, not a database.
- **Consequences:** Mix leans easy and has no themes.

## D-007: Share by URL hash
- **Decision:** No server.
- **Consequences:** Old links should stay valid.
