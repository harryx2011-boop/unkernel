# context: harryx2011-boop/unkernel (fork)

Fork of pithings/unkernel (GPL-2.0). Upstream code is unchanged; this fork adds `glass/`, a static web app on the unkernel SDK. Full state and next steps: `glass/BRIEF.md`.

## Current state

- `glass/` runs in Chrome/Edge 137+: Alpine in xterm.js, Wisp network (default `wss://wisp.mercurywork.shop/`), Claude chat with the user's own key, Bandit panel, saved SSH hosts, SQLite with JSON export.
- LIVE at https://unkernel-local.surge.sh (deploy command in `glass/BRIEF.md`).

## Log

- 2026-12-02: the browser shell (sidebar, tabs, address bar, Claude page) rebuilt in `glass/` because commits 5369946..7b945fb never reached GitHub, then restyled: Achroma tokens from the live build plus a liquid-glass material, Geist, a drifting aurora and a lit rim on every pane. Old chats are reachable under 768 px through a glass drawer. 29/29 tests, build, and browser screenshots at 1440 and 390.
- 2026-12-01: Google sign-in gate (Clerk app "unkernel Glass": Google only, restricted sign-up, allowlist of Harry's email enforced on sign-in). The gate runs in the browser; details and limit in `glass/BRIEF.md`.
- 2026-12-01: deployed to unkernel-local.surge.sh (Harry's name). Gzipped kernel (12.69 to 4.84 MB), service-worker cache for hashed build files (warm shell 0.73 s), fix for surge gzipping the distro image short (range fetch in the service worker), glass edge band removed.
- 2026-12-01: code-reviewer pass on a027e79 found 12 defects (2 high: SQL and shell injection through data import); all fixed, 24 unit tests, Bandit login and live chat checked again on the built site served without isolation headers.
- 2026-12-01: first commit a027e79 pushed (glass app, 17 unit tests, browser checks of boot, Bandit login and chat). Fixed a React crash from `scrollTo` returning a Promise in current Chromium. code-reviewer pass dispatched on the commit.
- 2026-11-30: forked; Harry's picks recorded in `glass/BRIEF.md`.
