# unkernel Glass

Real Alpine Linux in the browser (unkernel, a Linux kernel built as WebAssembly) with Claude beside the terminal, an OverTheWire Bandit tracker and saved SSH hosts. A static site: no server of its own.

The shell is a small browser over the machine: sidebar, tabs with back and forward, an address bar (`unkernel://claude`, a page name, or a web address), and pages that stay mounted while Linux runs behind them. The look is Achroma with a liquid-glass material: see `TOKENS.md`.

## Run it

```sh
npm install
npm run fetch-distro   # downloads alpine.erofs into public/distros (checked by sha256)
npm run dev            # http://localhost:5173
npm test
npm run build          # dist/ is the whole site
npx surge dist <name>.surge.sh
```

Needs Chrome or Edge 137 or newer (WebAssembly JSPI).

## How it fits together

| Part | Where | Notes |
| --- | --- | --- |
| Linux | `src/vm/` | `createKernel` from the `unkernel` SDK; data disk in OPFS (worker mode) or IndexedDB |
| Terminal | `src/terminal/` | xterm.js; the kernel log is hidden until Alpine's welcome line |
| Network | Settings, Network relay | Wisp relay; default `wss://wisp.mercurywork.shop/` (Mercury Workshop) |
| Claude | `src/ai/` | Direct browser calls to the Messages API with the user's key; streaming |
| Storage | `src/db/` | sqlite-wasm on `kvvfs` (localStorage); JSON export and import |
| Pages | `src/pages/registry.ts` | One entry per page: add a page = one module + one line |
| Shell | `src/shell/` | Sidebar, top bar, tab state (`src/App.tsx`) |
| Isolation | `public/coi-sw.js` | Service worker adds COOP/COEP on hosts that cannot set headers |

The API key is never part of the build. Each user pastes their own; it stays in that browser's localStorage.

## License

GPL-2.0-only, like unkernel's kernel. See `../LICENSE`.
