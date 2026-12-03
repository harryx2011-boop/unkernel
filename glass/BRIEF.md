# unkernel Glass: brief

Status: the proxied browser build (2026-12-03) is in the working tree, built and
checked locally. `npm run build` produces `dist/`; `node server/index.mjs` serves
it together with the Wisp relay on `/wisp/`. Target:
https://luciddreamingforreal.surge.sh — **not published**; Surge serves static
files only and cannot run the relay, so the site needs a Node host.

The product is the terminal, the Browser, Claude and Settings. Bandit and the
saved SSH-hosts page were removed on 2026-12-03.

## What it is

A web app that boots real Alpine Linux in the browser through the unkernel SDK
and browses the web through its own proxy:

- a full-screen terminal (xterm.js) on the VM, disk kept in OPFS;
- a Browser page: Scramjet rewrites proxied pages inside a same-origin iframe and
  libcurl fetches them over the app's Wisp relay, so the destination never sees
  the tab and pages are not blocked by CORS or frame headers;
- a Browser home page: an omni search/address bar with a live Search/Open hint,
  eight shortcuts, and a purple gradient ASCII field drawn once per size. The
  app opens here, and the proxy bundles are not fetched until the first
  navigation;
- a Claude page that streams from the Messages API with the user's own key,
  keeps chats in SQLite and can read the last screen of the terminal;
- JSON export and import of chats, because school PCs wipe browser data.

One Node server (`server/`) serves `dist/`, the Scramjet bundles and the Wisp
relay; there is no other backend. The shell is a small browser over the machine:
sidebar, tabs with back/forward, address bar, and pages that stay mounted while
Linux runs behind them.

## Proxy

- `@mercuryworkshop/scramjet` 2.1.0, `scramjet-controller` 0.1.0 and
  `libcurl-transport` 2.0.5, served from `public/proxy/`. The files are copied
  out of `node_modules` by `scripts/proxy-assets.mjs` (gitignored) on every dev
  start and build.
- One root service worker, `public/coi-sw.js`, does both jobs: COOP/COEP on
  hosts that cannot set headers, and Scramjet's routing (`shouldRoute`/`route`
  from `controller.sw.js`).
- The relay is this origin's `/wisp/`: a WebSocket server (`wisp-js`) in the same
  Node process. Settings has a relay field; empty means same origin.
- `src/browser/scramjet.ts` loads the three bundles only on the first
  navigation away from the Browser home; opening the app loads none. Their npm
  entry points are stubs that read globals, so the terminal's bundle never
  carries the 2 MB transport.

### Serving

```sh
cd glass
npm install
npm run fetch-distro   # public/distros/alpine.erofs, checked by sha256
npm run serve          # build, then node server/index.mjs on :3000
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT`, `HOST` | `3000`, `0.0.0.0` | listen address |
| `GLASS_WISP_ORIGINS` | empty | extra allowed `Origin` values, comma-separated |
| `GLASS_WISP_ALLOW_ANY` | off | accept any Origin; only behind a tunnel that rewrites Host |
| `GLASS_WISP_ALLOW_LOOPBACK` | off | let the relay reach loopback addresses |
| `GLASS_WISP_ALLOW_NO_ORIGIN` | off | allow non-browser clients with no Origin |
| `GLASS_MAX_CONNECTIONS` | 64 | HTTP connections |
| `GLASS_MAX_WISP_CONNECTIONS` | 16 | relay WebSockets; extras get 503 |
| `GLASS_WISP_LOG` | `warn` | `debug`, `info`, `warn`, `error`, `silent` |

`GET /healthz` reports uptime, RSS, heap, open reads and the relay limits.

The server answers single `Range` requests (206 + `Content-Range`, 416 past the
end) and sends `Accept-Ranges: bytes`. unkernel reads the distro image by random
access and refuses a host that answers with the whole file; that is why Vite's
dev server worked and a naive static server does not. It also sets COOP/COEP on
every response and serves only GET/HEAD.

### Memory

Measured 2026-12-03 in Chrome (cloud browser) on the built server:

- signed-out gate, fresh tab (the shipped build, Clerk loaded): **7.8 MB used,
  10.1 MB total**;
- the home page adds no proxy code (no Scramjet/libcurl request until the first
  navigation); its ASCII canvas is one 1.5× backing store, limited to while the
  home page is up;
- signed in, Alpine booted and the Browser page showing a proxied example.com:
  **19.7 MB used, 20.5 MB total** (`performance.memory`). That figure comes
  from the verification build — this tree with the gate bypassed for the run —
  because signing in needs the owner's Google account, so the same page cannot
  be reached on the gated build here;
- server RSS: **80 MiB**, heap 11.3 MB, one relay socket (`/healthz`);
- guest RAM: **256 MiB** WebAssembly memory, fixed at boot (`src/vm/kernel.ts`);
  Alpine itself starts in ~48 MiB.

Bounds that keep those numbers flat:

- relay: 64 streams per WebSocket, 16 WebSockets, 32-chunk stream buffer
  (wisp-js's default is 128), 4 MiB socket write queue, a 1 s sweeper, and a
  destroyed read stream when a download is aborted;
- HTTP: 64 connections, 10 s headers, 15 s request, 5 s keep-alive;
- app: the VM boot log is held only to its last 128 KiB (`src/vm/tail.ts`),
  Claude SSE deltas are coalesced per animation frame, SQLite runs a 1 MiB page
  cache, xterm keeps 500 lines of scrollback, Clerk/SQLite/chat/settings are
  lazy chunks.

Not measured: a before/after baseline, a phone, or two relay sockets at once.

## Design: clean Achroma (2026-12-03)

The earlier liquid-glass material was measured as too heavy: saturated violet
over content, per-field blur, wet sheens and grain. It was replaced with a flat,
precise system:

- **Room:** ground #070708, ink #f3f3f4, hairline lines, one still violet/teal
  light low in the frame. No grain, no animated aurora, no specular passes.
- **Panes:** the sidebar (`.rail`), top bar (`.bar`), cards (`.card`), drawers
  (`.drawer`) and fields are flat surfaces one luminance step above the ground,
  separated by 1 px lines. Only the top bar blurs slightly.
- **Type:** Geist Variable and Geist Mono. Page titles 15 px, UI 12.5–13.5 px,
  labels 10.5 px uppercase with 0.1 em tracking, muted text at 7.9:1.
- **Layout:** sidebar 248 px (280 px phone drawer); top bar 52 px; page column
  840 px; chat rail 272 px and a 760 px message column. Settings is a divided
  list inside one card. The Browser page is a full-height frame under the shell's
  address bar; before the first page loads it shows the home page, and a Home
  button in the shell chrome returns to it, and the location (home or a URL) is
  persisted so closing the tab does not turn home back into the last site. The
  app opens on the home page; the terminal stays one sidebar click away, and in
  the tab history behind the browser. The home page is the one deliberate
  exception to Achroma: a violet radial gradient with a dithered ASCII field
  (`AsciiBackdrop.tsx`, deterministic value noise, one canvas paint per resize,
  DPR capped at 1.5).
- **Icons:** Lucide throughout. Page icons (Terminal, Globe2, MessageSquare,
  Settings) and the three sidebar shortcuts (MonitorSmartphone, Sparkles,
  GitBranch) are line icons at 1.6–1.7 stroke.
- **Terminal:** always solid black.

Removed: `src/bandit/`, the Bandit and hosts tables, `src/hosts/`,
`LiquidFilter`, the SVG displacement map, the unused textarea UI component.

## Shell

- `src/App.tsx`: tab state, visit/back/forward/close, Alt+1..4, Ctrl/Cmd+L,
  phone sidebar drawer, sign out, the persisted Browser URL and address bar.
- `src/shell/tabs.ts`: the tab reducer, with tests. `src/shell/address.ts`: the
  address parser, with tests. `src/pages/meta.ts`: one metadata list that feeds
  the registry, the address aliases and the sidebar.
- `src/browser/BrowserPage.tsx`: the proxied frame, 30 s load timeout, own
  history (50 entries), home as a first-class location (`home` in its public
  state; no frame event can pull the overlay away), navigation by URL rather
  than frame history, and the address read back out of the proxy URL. The
  controller is created on the first navigation, so the home page boots with no
  proxy code.
  `src/browser/scramjet.ts`: lazy bundles and the one controller.
- `src/pages/registry.ts`: Terminal, Browser, Claude, Settings.

## Deploy

```sh
cd glass
npm run build
node server/index.mjs            # PORT/HOST as needed
```

The app and relay must be served by this Node process (or something that speaks
the same routes). Terminate TLS in front of it; the relay is a WebSocket on the
same origin, so the proxy needs an upgrade route. Caddy does both by default:

```
glass.example {
    reverse_proxy 127.0.0.1:3000
}
```

With nginx, keep `proxy_set_header Host $host;` and add
`proxy_set_header Upgrade $http_upgrade;` plus
`proxy_set_header Connection "upgrade";` on the location that carries `/wisp/`.
If the proxy rewrites the Host the app sees, list the public origin in
`GLASS_WISP_ORIGINS`; otherwise the upgrade is refused with 403, which is the
relay keeping other sites from using it through a visitor's browser.

Before calling a public host live:

1. **Hosting.** A Node host with WebSocket support; Surge cannot run `/wisp/`.
   Put TLS in front: a page on `https://` needs `wss://` for the relay.
2. **Relay origins.** Same-origin works out of the box. Behind a reverse proxy
   that rewrites Host, list the public origins in `GLASS_WISP_ORIGINS`; reserve
   `GLASS_WISP_ALLOW_ANY=1` for a tunnel you control.
3. **Clerk origins.** The sign-in gate uses Clerk (development instance
   `app_3MtnzjWtNNciKkDqM307LwDNGxA`). Add the new origin to its allowed origins
   or Google sign-in fails even though the page loads.
4. Rotate the Anthropic key that was compiled into the old public bundle; the
   current source has no built-in key.

## License

`glass/package.json` is GPL-2.0-only, like unkernel's kernel. The proxy
components are AGPL-3.0-only (Scramjet, scramjet-controller,
libcurl-transport, wisp-js); `scripts/proxy-assets.mjs` copies their license
texts into `public/proxy/LICENSES`. Serving the built site combines GPL-2.0-only
code with AGPL-3.0 components, and the AGPL asks that the corresponding source
of the served version be offered to its network users. That is a decision for
the owner; the code only keeps the notices next to the bundles.

## Sign-in lock (2026-12-01, Harry's pick: "Clerk inside the page")

- Clerk app "unkernel Glass", development instance. Google only; sign-up
  `restricted` to the owner's email; sessions end after 2 h idle or 12 h total.
- `src/auth/AuthGate.tsx` mounts nothing until `src/auth/allow.ts` passes a
  verified primary email whose SHA-256 matches the owner's. Anyone else is
  signed out.
- The gate runs in the browser: the files are served to anyone and the code is
  public on GitHub. A server-side lock needs Cloudflare Access or similar.

## Facts kept from the first build

- unkernel v0.3.0-261130-3ef745b (npm `unkernel`). The distro image is hosted
  next to the page; `scripts/fetch-distro.mjs` downloads it into
  `public/distros/` (gitignored). The build gzips the kernel: 12.69 MB → 4.84 MB.
- `public/coi-sw.js` adds COOP/COEP where the host cannot, and fetches
  `alpine.erofs` with a `Range` request so a gzip-rewriting host cannot truncate
  it. Both are host-agnostic.
- Wisp: `wss://wisp.mercurywork.shop/` accepts other origins;
  `wisp.unkernel.dev` does not. Settings can override the relay.
- The API key lives only in the browser's localStorage and goes only to
  api.anthropic.com, with `anthropic-dangerous-direct-browser-access: true`.
  Saving stores the key first and verifies it second, so a refused test call
  (bad balance, blocked network, proxy) still leaves the key saved and shows the
  API's own error; a 401 in a reply links straight to Settings. A browser that
  refuses localStorage is reported in Settings instead of throwing, and a stored
  model ID that no longer exists falls back to the default. A Clear button
  removes a saved key.

## Checks (2026-12-03)

- 50/50 Vitest tests (10 files, including preferences, tab start, address and
  relay) and 8/8 server `node:test` tests; `tsc -b` and `npm run build` clean.
- On the built server: COOP/COEP and `/healthz`, all `public/proxy/` assets 200,
  missing asset 404, `Range` 206/416, Alpine boots to `Welcome to Alpine Linux`,
  and the Browser page loads `example.com` through `/~/sj/…` with its real body.
- Home page on the built server at 1440×900 and 390×844: 4- and 2-column
  shortcuts, no horizontal overflow, the ASCII canvas painted (mean sampled
  pixel rgb(130, 11, 170)), the omni bar switching Search → Open, `example.com`
  loading with the home page gone, the Home button clearing the address back to
  the home page, and the Wikipedia shortcut opening wikipedia.org through the
  proxy. With a dummy key, Settings saved it, showed the API's 401 and the
  Claude page opened with its composer.
- Home lifecycle on the built server: the app lands on it with no
  scramjet/libcurl request in `performance`; a load finishing after Home stays
  behind the overlay; navigating from home works; Back from home returns to the
  page just left and Forward returns to home; Reload and Home are disabled at
  home; closing the Browser tab at home and reopening it lands on home again; a
  shortcut after that reopen still opens through the proxy.
- Not checked: a real Google sign-in on a new origin, a second relay, a phone
  (the 390 px layout was emulated in the desktop browser).

## Known gaps

- Main JS chunk is ~1.83 MB (gzip 580 kB); the libcurl bundle is 2.1 MB fetched
  on the first navigation.
- The terminal has no mobile modifier-key bar.
- A public host still needs the Clerk origin entry and a Node/WebSocket host.
- Proxied pages are served from the app's own origin, and the injected Scramjet
  runtime runs site JavaScript there. A hostile page could therefore read this
  origin's local storage, including the Anthropic key in `glass.prefs`. The
  structural fix is a second origin for the proxy prefix; until then the
  Settings hint says the key is only for sites you trust.
