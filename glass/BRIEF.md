# unkernel Glass: brief

Status: LIVE at https://unkernel-local.surge.sh (Harry picked the name, 2026-12-01; HTTPS forced). Built, reviewed, deployed (6f80ca0). Boot, Bandit level 0 login and Claude chat pass on the live URL.

## Sign-in lock (2026-12-01, Harry's pick: "Clerk inside the page")

- Clerk app "unkernel Glass" (`app_3MtnzjWtNNciKkDqM307LwDNGxA`, development instance; a production instance needs a domain Harry owns). Google is the only sign-in method (email code and password off). Sign-up mode is `restricted`, the allowlist holds only Harry's email and is enforced on sign-in, and his user was created ahead through the Backend API. Sessions end after 2 h idle or 12 h total.
- `src/auth/AuthGate.tsx` mounts nothing (no Linux boot, no stored key read) until `src/auth/allow.ts` passes: a verified primary email whose SHA-256 matches the owner's (the email itself is not in the repo or bundle). Any other signed-in user is signed out. Settings has Sign out.
- Clerk is bundled from npm (`@clerk/clerk-js/no-rhc`), so no script loads from a CDN, and it runs under COEP.
- Limit, told to Harry before he picked: the gate runs in the browser. surge serves the files to anyone, and the code is public on GitHub. A server-side lock needs Cloudflare Access or surge Pro `AUTH`.

## Speed (live URL, headless Edge, 2026-12-01)

| Measure | Value |
| --- | --- |
| Kernel download | 4.84 MB gzipped (was 12.69 MB: surge sends .wasm uncompressed, so the build writes a level-9 `.gz` the SDK unpacks) |
| Cold visit, page load to shell | 1.58 s (about 3.3 s from navigation, including the one service-worker reload) |
| Warm visit, page load to shell | 0.73 s (kernel and app files served from the service-worker cache) |

Deploy: `cd C:\devprojects\unkernel\glass && npm run build && npx surge dist https://unkernel-local.surge.sh`.

Live-only trap found: surge gzips `alpine.erofs` on the fly for a whole-file GET and the stream ends 19,804 bytes short (Linux falls back to the `base ~ #` rescue shell). `public/coi-sw.js` now fetches it as `Range: bytes=0-` (served uncompressed) and returns a full 200. `vite preview` had the same fault.

Updated 2026-11-30 (evening session). Fork: `C:\devprojects\unkernel` = GitHub `harryx2011-boop/unkernel` (fork of `pithings/unkernel`, GPL-2.0). The app lives in `glass/`.

## What it is

A static web app (deploys to surge.sh, runs on locked-down school PCs with no Node) that boots real Alpine Linux in the browser through the unkernel SDK, with:

- a full-screen terminal (xterm.js) on the VM, with the VM's disk kept in OPFS so changes survive reloads;
- a Claude chat sheet (like Luminous's Noted chat), calling the Anthropic API straight from the browser with the user's own key;
- a Bandit panel (OverTheWire levels 0 to 34, saved passwords, one-click SSH command);
- saved SSH hosts;
- SQLite (sqlite-wasm, `kvvfs` = stored in localStorage) for chats, Bandit progress and hosts, plus JSON export and import because school PCs wipe browser data.

Concept line: a glass cockpit over a live machine. The terminal is solid ground; the dock and side sheets float above it in Liquid Glass.
Directions: A "Cockpit" (full-bleed terminal, floating glass dock, right sheet) is being built. B "Split desk" (fixed two-pane, AI always visible) was named but not drawn; Harry was away.

## Harry's answers (2026-11-30)

| Question | Answer |
| --- | --- |
| Where it runs | Static site on surge.sh; school PCs cannot run Node |
| AI | Chat only, like Luminous's Noted; shadcn UI |
| SSH reach | Any host |
| Code base | Fork unkernel and publish under GPL |
| Network | A public Wisp relay |
| Look | Apple Liquid Glass |
| Model | Haiku 5.5 default (picker in Settings) |
| Storage | Chat history, Bandit progress, SSH hosts; localStorage plus data export |

## Facts checked this session

- The API key works from a browser-style call: HTTP 200 from `claude-haiku-5-5` with `anthropic-dangerous-direct-browser-access: true` (2026-11-30 21:47). The key is never written into the repo or the built site: the user pastes it in Settings and it stays in that browser's localStorage. Harry plans to rotate it; it appeared in a chat transcript.
- unkernel v0.3.0-261130-3ef745b (npm `unkernel`, release assets `alpine.erofs` 4.0 MB, `unkernel.wasm` 12.7 MB). The distro image must be hosted next to the page (range requests); `scripts/fetch-distro.mjs` downloads it into `public/distros/` (gitignored).
- unkernel's own Wisp server (`wss://wisp.unkernel.dev:6680/`) only accepts its own origins, so the surge copy needs another relay. The relay URL is a Settings field. A news report (The Hacker News, 2026-07-14) found malicious public Wisp endpoints, so pick a relay run by a known group; SSH stays end-to-end encrypted through any relay.
- Cross-origin isolation (COOP/COEP) speeds the VM up (worker mode, several CPUs). surge.sh cannot set custom headers, so `public/coi-sw.js` adds them with a service worker.

## Not done yet (update as work lands)

See the "State" section at the bottom.

## State (2026-12-01, early morning)

Working and checked in headless Edge:

- Boot: shell about 2.2 s after page load on the dev server, cross-origin isolated, data disk in OPFS. The kernel log is hidden until Alpine's welcome line.
- Network: the Mercury Workshop relay `wss://wisp.mercurywork.shop/` accepts other sites (handshake 327 ms). `wss://anura.pro/` also works; `wisp.unkernel.dev` refuses other sites.
- Bandit: Connect on level 0 installs openssh-client if missing, logs in with `bandit0`, and `ls -la` on the server shows `readme`. Host key is accepted once (`StrictHostKeyChecking=accept-new`) for Bandit only.
- Claude: key check, streaming reply that reads the terminal ("Your last command, `ls /nope`, tried to list a path that doesn't exist"), chat kept in History after a reload.
- Production build boots from a plain static server with no headers (the surge.sh case) through `public/coi-sw.js`.

Fixed on the way:

- `scrollTo` returns a Promise in current Chromium, so an arrow-body `useEffect` crashed React ("destroy is not a function").
- Alt+1..4 and Esc were swallowed by xterm (Alt+1 typed "1"); now caught in the capture phase.
- A second boot hit "disk in use"; boots now wait for the previous machine to exit.

Code review (2026-12-01, 12 findings, all fixed):

- Import ran SQL from JSON keys and could plant a shell command in a host port: `src/db/validate.ts` now checks every table, column, value and host before anything is deleted; `sshCommand` throws on a non-integer port.
- A JSON file that was not an export wiped all data: now refused with "Nothing was changed".
- "Type into terminal" ran multi-line blocks at once: lines are joined with `; ` and nothing runs before Enter. `</terminal` in terminal text is escaped in the prompt.
- The VM never got the terminal size; the disk was not synced before stop or on tab close; old output leaked into the new terminal after Restart; a rejected boot could jam later boots.
- Retry re-sent Claude's partial answer instead of the question; New chat and History did not stop a running reply; a storage error left "busy" stuck; closing the sheet threw away the chat (panels now stay mounted once opened).
- The first visit booted on IndexedDB and then reloaded onto OPFS (empty disk): the boot now waits for the service worker's reload.
- A non-JSON error page (school filter) showed "Unexpected token": now shows the status and the start of the body.

Known gaps:

- `vite preview` cuts the 4 MB image short (4,027,044 of 4,046,848 bytes) and Linux falls back to its rescue shell. A plain static server and the dev server are fine. Recheck on surge.sh after the first deploy.
- Main JS chunk is 2.2 MB (the unkernel SDK); not split yet.
- `@harry/button` carries `transition-all` from harry-ui; fix it in harry-ui, not here.
- Direction B ("Split desk") was named but never drawn; no artifact page of directions was published because Harry was away.
- No `visual-designer` critic pass yet.

## Next steps

1. Done: live at unkernel-local.surge.sh.
2. Rotate the API key (it sat in a chat transcript).
3. Critic pass and Direction B comp if Harry wants a choice.
