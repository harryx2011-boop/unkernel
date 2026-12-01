# context: harryx2011-boop/unkernel (fork)

Fork of pithings/unkernel (GPL-2.0). Upstream code is unchanged; this fork adds `glass/`, a static web app on the unkernel SDK. Full state and next steps: `glass/BRIEF.md`.

## Current state

- `glass/` runs in Chrome/Edge 137+: Alpine in xterm.js, Wisp network (default `wss://wisp.mercurywork.shop/`), Claude chat with the user's own key, Bandit panel, saved SSH hosts, SQLite with JSON export.
- Not deployed. The surge.sh name is Harry's pick.

## Log

- 2026-12-01: code-reviewer pass on a027e79 found 12 defects (2 high: SQL and shell injection through data import); all fixed, 24 unit tests, Bandit login and live chat checked again on the built site served without isolation headers.
- 2026-12-01: first commit a027e79 pushed (glass app, 17 unit tests, browser checks of boot, Bandit login and chat). Fixed a React crash from `scrollTo` returning a Promise in current Chromium. code-reviewer pass dispatched on the commit.
- 2026-11-30: forked; Harry's picks recorded in `glass/BRIEF.md`.
