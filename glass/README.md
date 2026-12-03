# unkernel Glass

Real Alpine Linux in the browser (unkernel, a Linux kernel built as WebAssembly), a proxied browser, and Claude beside the terminal.

The shell is a small browser over the machine: sidebar, tabs with back and forward, an address bar (`unkernel://claude`, a page name, or a web address), and pages that stay mounted while Linux runs behind them. The look is clean Achroma — a near-black room, hairline lines, one still light, Lucide icons — with Geist for type. See `TOKENS.md`.

Target domain: [luciddreamingforreal.surge.sh](https://luciddreamingforreal.surge.sh) — not published; Surge cannot run the relay, so a Node host is needed.

## Run it

```sh
npm install
npm run fetch-distro   # downloads alpine.erofs into public/distros (checked by sha256)
npm run dev            # http://localhost:5173, relay at /wisp/
npm test               # unit tests
npm run test:server    # server tests
npm run serve          # build, then serve dist/ + relay on http://localhost:3000
```

`npm run serve` is the real deployment shape: one Node process serves the built site, the Scramjet bundles and the Wisp relay. The app opens on the proxied browser's home page; the Scramjet bundles load on the first navigation. Needs Chrome or Edge 137 or newer (WebAssembly JSPI).

## How it fits together

| Part | Where | Notes |
| --- | --- | --- |
| Linux | `src/vm/` | `createKernel` from the `unkernel` SDK at 256 MiB; data disk in OPFS (worker mode) or IndexedDB |
| Terminal | `src/terminal/` | xterm.js; the kernel log is hidden until Alpine's welcome line |
| Browser | `src/browser/` | Scramjet rewrites pages in a same-origin iframe; home page with omni bar, shortcuts and a purple ASCII field; 30 s timeout; own history |
| Proxy engine | `public/proxy/` | Scramjet 2.1.0, controller 0.1.0, libcurl transport 2.0.5, copied from `node_modules` by `scripts/proxy-assets.mjs`; loaded on the first navigation |
| Relay | `server/`, Settings | wisp-js WebSocket server at `/wisp/` in the same process, used by default; the Settings field can point elsewhere |
| Server | `server/app.mjs` | static dist, COOP/COEP, `Range` 206, `/healthz`, connection and stream caps |
| Isolation | `public/coi-sw.js` | one root service worker: COOP/COEP where the host cannot set headers, plus Scramjet routing |
| Claude | `src/ai/` | Direct browser calls to the Messages API with the user's key; streaming |
| Storage | `src/db/` | sqlite-wasm on `kvvfs` (localStorage); JSON export and import of chats |
| Pages | `src/pages/` | `meta.ts` holds the shell metadata; `registry.ts` attaches components |
| Shell | `src/shell/` | Sidebar, top bar, tab reducer (`tabs.ts`), address parser (`address.ts`) |

The API key is never part of the build. Each user pastes their own; it stays in that browser's localStorage. Proxied pages run on the same origin as the app, so that storage is reachable from a page you browse; keep the key for sites you trust (`BRIEF.md` has the structural fix).

Relay limits (all in `server/wisp-config.mjs`): 64 streams per connection, 16 connections, 32-chunk stream buffer, 4 MiB socket write queue. `GLASS_WISP_ORIGINS` adds allowed Origins when a reverse proxy rewrites Host.

## License

GPL-2.0-only, like unkernel's kernel. The proxy components under `public/proxy/` are AGPL-3.0-only and ship their notices in `public/proxy/LICENSES`; running the served site therefore puts AGPL obligations on the operator. See `BRIEF.md`.
